/* ---------------------------------------------------------------------------
 * wv_shader_glass.inl - your shader, drawn under the page by the compositor
 *
 * The compositor's own glass (wv_compositor.inl) never trails the window,
 * but it only has Direct2D's fixed effects. The page's glass
 * (wv_backdrop.inl) runs any shader, but its picture takes a long road -
 * screen copy, C, shared memory, the page, WebGL, WebView2, Windows - and
 * the window's moves take another, so the two drift apart and the glass
 * shakes behind a moving window.
 *
 * This is both. The same screen copy, but it stays in C: it goes up to the
 * GPU as a texture, two passes blur it, and a pixel shader that the page
 * hands over as HLSL text draws the glass into a swapchain that the
 * compositor shows under the browser:
 *
 *     webview_backdrop_start(&w, 30, 2, 128);        the screen copy
 *     webview_compositor_glass_start(&w, WEBVIEW_CGLASS_SHADER);
 *     webview_compositor_glass_shader(&w, hlsl);     the page's shader
 *     webview_compositor_glass_rects(&w, "...");     where the panes are
 *
 * WHY IT DOES NOT SHAKE. Nothing waits for a new picture: the glass is
 * drawn again from the last one, shifted by how far the window went since
 * it was taken. And it is drawn BEFORE the window moves: Windows asks the
 * window first (WM_WINDOWPOSCHANGING, with the position it is going to
 * have), the glass is drawn for that position and presented, waiting for a
 * free buffer, and only then does the move go ahead. So the new position
 * and the glass for it reach the screen in the same refresh.
 *
 *   The first version drew after the move (WM_MOVE) and never waited. A
 *   drag sends several moves per refresh; once one frame was queued, the
 *   later ones were dropped, so the glass on screen was for an earlier
 *   position than the window's - 2 or 3 pixels behind, more the faster the
 *   drag. Waiting for the buffer also paces the moves to one per refresh,
 *   which is what keeps the two in step.
 *
 * What changes BEHIND the window (a video) still waits for the next
 * picture, a frame or two. A move faster than the picture's margin per
 * frame shows the margin's edge, so this mode wants a bigger margin.
 *
 * THE SHADER. Plain HLSL, compiled at run time (d3dcompiler_47.dll, part of
 * Windows 10). It defines one function:
 *
 *     float3 glass(float2 p, float2 size, float2 pixel)
 *
 * p is a point of the pane in CSS pixels, top-left 0,0; size is the pane's
 * size in CSS pixels; pixel is the window pixel, for grain. It has:
 *
 *     sharp_at(p)   the desktop behind p, as captured
 *     soft_at(p)    the same, blurred (webview_compositor_glass_set's blur)
 *     mask_at(uv)   a grey picture the app uploads, 0..1 over the pane
 *     g_time        seconds, for animation
 *     g_radius      the pane's corner radius, CSS pixels
 *     g_dpr         window pixels per CSS pixel
 *     params[16]    float4s the app sets with webview_compositor_glass_param
 *
 * The library rounds and antialiases the corners itself, per pane, so the
 * shader only fills the pane. Compile errors land in the status line, with
 * line numbers counted from the top of the page's shader.
 *
 * Direct3D 11 is loaded at run time, so the exe still starts on XP.
 *
 * Included by webview.h after wv_compositor.inl, which calls into it.
 * -------------------------------------------------------------------------*/

#include <d3d11.h>
#include <dxgi1_2.h>
#include <d3dcompiler.h>

/* ================================================================== the ids */

static const GUID wvsg_IID_IDXGIDevice = {
    0x54EC77FA, 0x1377, 0x44E6, {0x8C, 0x32, 0x88, 0xFD, 0x5F, 0x44, 0xC8, 0x4C}};
static const GUID wvsg_IID_IDXGIDevice1 = {
    0x77DB970F, 0x6276, 0x48BA, {0xBA, 0x28, 0x07, 0x01, 0x43, 0xB4, 0x39, 0x2C}};
static const GUID wvsg_IID_IDXGIFactory2 = {
    0x50C83A1C, 0xE072, 0x4C48, {0x87, 0xB0, 0x36, 0x30, 0xFA, 0x36, 0xA6, 0xD0}};
static const GUID wvsg_IID_ID3D11Texture2D = {
    0x6F15AAF2, 0xD208, 0x4E89, {0x9A, 0xB4, 0x48, 0x95, 0x35, 0xD3, 0x4F, 0x9C}};
static const GUID wvsg_IID_ICompositorInterop = {
    0x25297D5C, 0x3AD4, 0x4C9C, {0xB5, 0xCF, 0xE3, 0x6A, 0x38, 0x51, 0x23, 0x30}};

/* ICompositorInterop: a DXGI swapchain as a composition surface */
typedef struct wvsg_interop wvsg_interop;
struct wvsg_interop_vtbl {
  WVCG_IUNKNOWN(wvsg_interop);
  void *CreateCompositionSurfaceForHandle;
  HRESULT(STDMETHODCALLTYPE *CreateCompositionSurfaceForSwapChain)(
      wvsg_interop *, IUnknown *swapchain, wvcg_unknown **surface);
};
struct wvsg_interop {
  const struct wvsg_interop_vtbl *v;
};

/* ================================================================ the HLSL */

/* A triangle that covers the target, with its texture coordinates. */
static const char webview_sglass_vs_hlsl[] =
    "struct vout { float4 pos : SV_Position; float2 uv : TEXCOORD0; };\n"
    "vout main(uint id : SV_VertexID) {\n"
    "  vout o;\n"
    "  float2 t = float2((id << 1) & 2, id & 2);\n"
    "  o.uv = t;\n"
    "  o.pos = float4(t * float2(2.0, -2.0) + float2(-1.0, 1.0), 0.0, 1.0);\n"
    "  return o;\n"
    "}\n";

/* One direction of a gaussian blur; run twice, across then down. */
static const char webview_sglass_blur_hlsl[] =
    "Texture2D g_source : register(t0);\n"
    "SamplerState g_linear : register(s0);\n"
    "cbuffer blur : register(b0) { float2 g_step; float g_sigma; float g_pad; };\n"
    "float4 main(float4 pos : SV_Position, float2 uv : TEXCOORD0) : SV_Target {\n"
    "  if (g_sigma < 0.3) { return g_source.SampleLevel(g_linear, uv, 0); }\n"
    "  int taps = (int)min(ceil(g_sigma * 3.0), 48.0);\n"
    "  float3 sum = 0.0;\n"
    "  float total = 0.0;\n"
    "  [loop] for (int i = -taps; i <= taps; i++) {\n"
    "    float k = exp(-(float)(i * i) / (2.0 * g_sigma * g_sigma));\n"
    "    sum += g_source.SampleLevel(g_linear, uv + g_step * i, 0).rgb * k;\n"
    "    total += k;\n"
    "  }\n"
    "  return float4(sum / total, 1.0);\n"
    "}\n";

/* What every page shader can use, before the page's code. */
static const char webview_sglass_prelude_hlsl[] =
    "Texture2D g_sharp : register(t0);\n"
    "Texture2D g_soft : register(t1);\n"
    "Texture2D g_mask : register(t2);\n"
    "SamplerState g_linear : register(s0);\n"
    "cbuffer glass : register(b0) {\n"
    "  float2 g_window;\n"     /* the client area, window pixels          */
    "  float g_dpr;\n"         /* window pixels per CSS pixel             */
    "  float g_time;\n"        /* seconds                                 */
    "  float2 g_shift;\n"      /* the window moved since the picture, px  */
    "  float2 g_picture;\n"    /* the picture's size, window pixels       */
    "  float g_margin;\n"      /* desktop around the window in it, px     */
    "  float g_pane_count;\n"
    "  float2 g_pad;\n"
    "  float4 g_panes[8];\n"   /* x, y, width, height, window pixels      */
    "  float4 g_radii[8];\n"   /* .x: the corner radius, window pixels    */
    "  float4 params[16];\n"   /* the app's own                           */
    "};\n"
    "static float2 g_pane;\n"  /* the pane being drawn: its corner, CSS px */
    "static float g_radius;\n" /* ...and its radius, CSS px               */
    "float2 to_uv(float2 p) {\n"
    "  return ((g_pane + p) * g_dpr + g_shift + g_margin) / g_picture;\n"
    "}\n"
    "float3 sharp_at(float2 p) { return g_sharp.SampleLevel(g_linear, to_uv(p), 0).rgb; }\n"
    "float3 soft_at(float2 p) { return g_soft.SampleLevel(g_linear, to_uv(p), 0).rgb; }\n"
    "float mask_at(float2 uv) { return g_mask.SampleLevel(g_linear, uv, 0).r; }\n"
    "#line 1 \"glass\"\n";

/* After the page's code: find the pane under each pixel, round its corners
   and call the page's glass() for it. */
static const char webview_sglass_main_hlsl[] =
    "\n#line 1 \"library\"\n"
    "float sglass_box(float2 p, float2 b, float r) {\n"
    "  float2 q = abs(p) - b + r;\n"
    "  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;\n"
    "}\n"
    "float4 main(float4 pos : SV_Position) : SV_Target {\n"
    "  [loop] for (int i = 0; i < (int)g_pane_count; i++) {\n"
    "    float4 r = g_panes[i];\n"
    "    float2 half_size = r.zw * 0.5;\n"
    "    float corner = min(g_radii[i].x, min(half_size.x, half_size.y));\n"
    "    float d = sglass_box(pos.xy - (r.xy + half_size), half_size, corner);\n"
    "    if (d < 0.5) {\n"
    "      float cover = saturate(0.5 - d);\n"
    "      g_pane = r.xy / g_dpr;\n"
    "      g_radius = corner / g_dpr;\n"
    "      float3 c = saturate(glass((pos.xy - r.xy) / g_dpr, r.zw / g_dpr, pos.xy));\n"
    "      return float4(c * cover, cover);\n"
    "    }\n"
    "  }\n"
    "  return float4(0.0, 0.0, 0.0, 0.0);\n"
    "}\n";

/* ================================================================= the state */

#define WEBVIEW_SGLASS_PANES 8

/* The constant buffer, exactly as the prelude's cbuffer glass lays it out:
   every row 16 bytes. */
struct webview_sglass_constants {
  float window[2];
  float dpr;
  float time;
  float shift[2];
  float picture[2];
  float margin;
  float pane_count;
  float pad[2];
  float panes[WEBVIEW_SGLASS_PANES][4];
  float radii[WEBVIEW_SGLASS_PANES][4];
  float params[16][4];
};

struct webview_sglass_blur_constants {
  float step[2];
  float sigma;
  float pad;
};

/* A texture the shaders read, and the view they read it through. Targets
   are drawn into as well. */
struct webview_sglass_texture {
  ID3D11Texture2D *texture;
  ID3D11ShaderResourceView *view;
  ID3D11RenderTargetView *target;
  int width;
  int height;
};

static struct {
  int on;      /* the compositor's source is the shader: frames come here */
  HWND window; /* whose client area the swapchain covers                  */
  ID3D11Device *device;
  ID3D11DeviceContext *context;
  IDXGISwapChain1 *swapchain;
  ID3D11RenderTargetView *back; /* the swapchain's back buffer */
  int width;
  int height;
  wvcg_unknown *brush; /* the swapchain, as a composition brush */
  ID3D11VertexShader *vertex;
  ID3D11PixelShader *blurrer;
  ID3D11PixelShader *glass; /* NULL until the page's shader compiles */
  ID3D11SamplerState *linear;
  ID3D11Buffer *constants;
  ID3D11Buffer *blur_constants;
  /* the picture: as captured, half blurred, blurred */
  struct webview_sglass_texture sharp;
  struct webview_sglass_texture across;
  struct webview_sglass_texture soft;
  struct webview_sglass_texture mask;
  unsigned char *bgra; /* the frame, converted for the GPU */
  size_t bgra_size;
  /* where and how the picture was taken */
  int have_picture;
  int shot_x;
  int shot_y;
  int scale;
  int margin;
  int soft_dirty; /* blur again before the next draw */
  float blur;     /* window pixels */
  int animate;    /* draw on every display refresh */
  int pending;    /* a draw the GPU had no room for yet */
  POINT drawn;    /* the client area's corner the last frame was drawn for */
  struct webview_sglass_constants k;
  LARGE_INTEGER start;
  LARGE_INTEGER frequency;
  char note[400]; /* the last compile error or failure, for the status */
} webview_sglass;

typedef HRESULT(WINAPI *wvsg_create_device_fn)(
    IDXGIAdapter *, D3D_DRIVER_TYPE, HMODULE, UINT, const D3D_FEATURE_LEVEL *,
    UINT, UINT, ID3D11Device **, D3D_FEATURE_LEVEL *,
    ID3D11DeviceContext **);
typedef HRESULT(WINAPI *wvsg_compile_fn)(const void *, SIZE_T, const char *,
                                         const D3D_SHADER_MACRO *,
                                         ID3DInclude *, const char *,
                                         const char *, UINT, UINT,
                                         ID3DBlob **, ID3DBlob **);

static wvsg_create_device_fn wvsg_create_device = NULL;
static wvsg_compile_fn wvsg_compile = NULL;

#define WVSG_RELEASE(object)                                                 \
  do {                                                                       \
    if ((object) != NULL) {                                                  \
      (object)->lpVtbl->Release(object);                                     \
      (object) = NULL;                                                       \
    }                                                                        \
  } while (0)

/* d3d11.dll and the shader compiler, found at run time. 1 when both are. */
static int webview_sglass_load(void) {
  static int tried = 0;
  HMODULE d3d;
  HMODULE compiler;
  if (tried) {
    return (wvsg_create_device != NULL) && (wvsg_compile != NULL);
  }
  tried = 1;
  d3d = LoadLibraryA("d3d11.dll");
  compiler = LoadLibraryA("d3dcompiler_47.dll");
  if (d3d != NULL) {
    wvsg_create_device = (wvsg_create_device_fn)(void *)GetProcAddress(
        d3d, "D3D11CreateDevice");
  }
  if (compiler != NULL) {
    wvsg_compile =
        (wvsg_compile_fn)(void *)GetProcAddress(compiler, "D3DCompile");
  }
  return (wvsg_create_device != NULL) && (wvsg_compile != NULL);
}

/* Note what failed, for the status line. Returns hr. */
static HRESULT webview_sglass_fail(const char *what, HRESULT hr) {
  snprintf(webview_sglass.note, sizeof(webview_sglass.note),
           "%s failed (0x%08lX)", what, (unsigned long)hr);
  webview_print_log(webview_sglass.note);
  return FAILED(hr) ? hr : E_FAIL;
}

/* ============================================================== the shaders */

/* Compile HLSL text into a shader. Errors go to the note, first lines
   first, and the result is NULL. */
static ID3DBlob *webview_sglass_compile(const char *source, size_t length,
                                        const char *profile) {
  ID3DBlob *code = NULL;
  ID3DBlob *errors = NULL;
  HRESULT hr = wvsg_compile(source, length, "glass", NULL, NULL, "main",
                            profile, D3DCOMPILE_OPTIMIZATION_LEVEL3, 0, &code,
                            &errors);
  if (FAILED(hr)) {
    const char *text = (errors != NULL)
                           ? (const char *)errors->lpVtbl->GetBufferPointer(
                                 errors)
                           : "no message";
    snprintf(webview_sglass.note, sizeof(webview_sglass.note),
             "shader did not compile: %s", text);
    webview_print_log(webview_sglass.note);
    WVSG_RELEASE(code);
  }
  WVSG_RELEASE(errors);
  return code;
}

static HRESULT webview_sglass_pixel_shader(const char *source, size_t length,
                                           ID3D11PixelShader **out) {
  ID3DBlob *code = webview_sglass_compile(source, length, "ps_4_0");
  HRESULT hr;
  if (code == NULL) {
    return E_FAIL;
  }
  hr = webview_sglass.device->lpVtbl->CreatePixelShader(
      webview_sglass.device, code->lpVtbl->GetBufferPointer(code),
      code->lpVtbl->GetBufferSize(code), NULL, out);
  WVSG_RELEASE(code);
  return hr;
}

/* ============================================================== the device */

static HRESULT webview_sglass_buffer(UINT size, ID3D11Buffer **out) {
  D3D11_BUFFER_DESC desc;
  ZeroMemory(&desc, sizeof(desc));
  desc.ByteWidth = size;
  desc.Usage = D3D11_USAGE_DEFAULT;
  desc.BindFlags = D3D11_BIND_CONSTANT_BUFFER;
  return webview_sglass.device->lpVtbl->CreateBuffer(webview_sglass.device,
                                                     &desc, NULL, out);
}

static void webview_sglass_default_mask(void);

/* The GPU, the two fixed shaders, a sampler and the constant buffers.
   Hardware first; WARP (the CPU) where there is none. */
static HRESULT webview_sglass_device(void) {
  static const D3D_FEATURE_LEVEL levels[] = {
      D3D_FEATURE_LEVEL_11_0, D3D_FEATURE_LEVEL_10_1, D3D_FEATURE_LEVEL_10_0};
  ID3DBlob *code;
  D3D11_SAMPLER_DESC sampler;
  HRESULT hr;

  if (webview_sglass.device != NULL) {
    return S_OK;
  }
  if (!webview_sglass_load()) {
    return webview_sglass_fail("d3d11.dll or d3dcompiler_47.dll",
                               HRESULT_FROM_WIN32(ERROR_MOD_NOT_FOUND));
  }
  hr = wvsg_create_device(NULL, D3D_DRIVER_TYPE_HARDWARE, NULL,
                          D3D11_CREATE_DEVICE_BGRA_SUPPORT, levels, 3,
                          D3D11_SDK_VERSION, &webview_sglass.device, NULL,
                          &webview_sglass.context);
  if (FAILED(hr)) {
    hr = wvsg_create_device(NULL, D3D_DRIVER_TYPE_WARP, NULL,
                            D3D11_CREATE_DEVICE_BGRA_SUPPORT, levels, 3,
                            D3D11_SDK_VERSION, &webview_sglass.device, NULL,
                            &webview_sglass.context);
  }
  if (FAILED(hr)) {
    return webview_sglass_fail("D3D11CreateDevice", hr);
  }
  code = webview_sglass_compile(webview_sglass_vs_hlsl,
                                sizeof(webview_sglass_vs_hlsl) - 1, "vs_4_0");
  if (code == NULL) {
    return E_FAIL;
  }
  hr = webview_sglass.device->lpVtbl->CreateVertexShader(
      webview_sglass.device, code->lpVtbl->GetBufferPointer(code),
      code->lpVtbl->GetBufferSize(code), NULL, &webview_sglass.vertex);
  WVSG_RELEASE(code);
  if (SUCCEEDED(hr)) {
    hr = webview_sglass_pixel_shader(webview_sglass_blur_hlsl,
                                     sizeof(webview_sglass_blur_hlsl) - 1,
                                     &webview_sglass.blurrer);
  }
  if (SUCCEEDED(hr)) {
    ZeroMemory(&sampler, sizeof(sampler));
    sampler.Filter = D3D11_FILTER_MIN_MAG_MIP_LINEAR;
    sampler.AddressU = D3D11_TEXTURE_ADDRESS_CLAMP;
    sampler.AddressV = D3D11_TEXTURE_ADDRESS_CLAMP;
    sampler.AddressW = D3D11_TEXTURE_ADDRESS_CLAMP;
    sampler.MaxLOD = D3D11_FLOAT32_MAX;
    hr = webview_sglass.device->lpVtbl->CreateSamplerState(
        webview_sglass.device, &sampler, &webview_sglass.linear);
  }
  if (SUCCEEDED(hr)) {
    hr = webview_sglass_buffer(sizeof(struct webview_sglass_constants),
                               &webview_sglass.constants);
  }
  if (SUCCEEDED(hr)) {
    hr = webview_sglass_buffer(sizeof(struct webview_sglass_blur_constants),
                               &webview_sglass.blur_constants);
  }
  if (FAILED(hr)) {
    return webview_sglass_fail("Direct3D setup", hr);
  }
  QueryPerformanceFrequency(&webview_sglass.frequency);
  QueryPerformanceCounter(&webview_sglass.start);
  webview_sglass_default_mask();
  return S_OK;
}

static void webview_sglass_texture_free(struct webview_sglass_texture *t) {
  WVSG_RELEASE(t->target);
  WVSG_RELEASE(t->view);
  WVSG_RELEASE(t->texture);
  t->width = 0;
  t->height = 0;
}

/* A texture of that size: `dynamic` ones the CPU writes, the others are
   drawn into. */
static HRESULT webview_sglass_texture_make(struct webview_sglass_texture *t,
                                           int width, int height,
                                           DXGI_FORMAT format, int dynamic) {
  D3D11_TEXTURE2D_DESC desc;
  HRESULT hr;
  if ((t->texture != NULL) && (t->width == width) && (t->height == height)) {
    return S_OK;
  }
  webview_sglass_texture_free(t);
  ZeroMemory(&desc, sizeof(desc));
  desc.Width = (UINT)width;
  desc.Height = (UINT)height;
  desc.MipLevels = 1;
  desc.ArraySize = 1;
  desc.Format = format;
  desc.SampleDesc.Count = 1;
  desc.Usage = dynamic ? D3D11_USAGE_DYNAMIC : D3D11_USAGE_DEFAULT;
  desc.BindFlags = D3D11_BIND_SHADER_RESOURCE |
                   (dynamic ? 0 : D3D11_BIND_RENDER_TARGET);
  desc.CPUAccessFlags = dynamic ? D3D11_CPU_ACCESS_WRITE : 0;
  hr = webview_sglass.device->lpVtbl->CreateTexture2D(webview_sglass.device,
                                                      &desc, NULL,
                                                      &t->texture);
  if (SUCCEEDED(hr)) {
    hr = webview_sglass.device->lpVtbl->CreateShaderResourceView(
        webview_sglass.device, (ID3D11Resource *)t->texture, NULL, &t->view);
  }
  if (SUCCEEDED(hr) && !dynamic) {
    hr = webview_sglass.device->lpVtbl->CreateRenderTargetView(
        webview_sglass.device, (ID3D11Resource *)t->texture, NULL,
        &t->target);
  }
  if (FAILED(hr)) {
    webview_sglass_texture_free(t);
    return hr;
  }
  t->width = width;
  t->height = height;
  return S_OK;
}

/* Copy pixels into a dynamic texture, row by row. */
static void webview_sglass_upload(struct webview_sglass_texture *t,
                                  const unsigned char *pixels, int row_bytes) {
  D3D11_MAPPED_SUBRESOURCE mapped;
  int y;
  if (FAILED(webview_sglass.context->lpVtbl->Map(
          webview_sglass.context, (ID3D11Resource *)t->texture, 0,
          D3D11_MAP_WRITE_DISCARD, 0, &mapped))) {
    return;
  }
  for (y = 0; y < t->height; y++) {
    memcpy((unsigned char *)mapped.pData + (size_t)y * mapped.RowPitch,
           pixels + (size_t)y * row_bytes, (size_t)row_bytes);
  }
  webview_sglass.context->lpVtbl->Unmap(webview_sglass.context,
                                        (ID3D11Resource *)t->texture, 0);
}

/* The mask before the app sends one: all white, "fogged everywhere". */
static void webview_sglass_default_mask(void) {
  static const unsigned char white = 255;
  if ((webview_sglass.mask.texture == NULL) &&
      SUCCEEDED(webview_sglass_texture_make(&webview_sglass.mask, 1, 1,
                                            DXGI_FORMAT_R8_UNORM, 1))) {
    webview_sglass_upload(&webview_sglass.mask, &white, 1);
  }
}

/* =========================================================== the swapchain */

static HRESULT webview_sglass_back_buffer(void) {
  ID3D11Texture2D *buffer = NULL;
  HRESULT hr = webview_sglass.swapchain->lpVtbl->GetBuffer(
      webview_sglass.swapchain, 0, &wvsg_IID_ID3D11Texture2D,
      (void **)&buffer);
  if (SUCCEEDED(hr)) {
    hr = webview_sglass.device->lpVtbl->CreateRenderTargetView(
        webview_sglass.device, (ID3D11Resource *)buffer, NULL,
        &webview_sglass.back);
  }
  WVSG_RELEASE(buffer);
  return hr;
}

/* A swapchain made for composition: flip model, premultiplied alpha, the
   size of the client area. One frame queued at most, so a draw is shown at
   the next refresh, not two later. */
static HRESULT webview_sglass_make_swapchain(int width, int height) {
  IDXGIDevice *dxgi = NULL;
  IDXGIDevice1 *dxgi1 = NULL;
  IDXGIAdapter *adapter = NULL;
  IDXGIFactory2 *factory = NULL;
  DXGI_SWAP_CHAIN_DESC1 desc;
  HRESULT hr;

  hr = webview_sglass.device->lpVtbl->QueryInterface(
      webview_sglass.device, &wvsg_IID_IDXGIDevice, (void **)&dxgi);
  if (SUCCEEDED(hr)) {
    hr = dxgi->lpVtbl->GetAdapter(dxgi, &adapter);
  }
  if (SUCCEEDED(hr)) {
    hr = adapter->lpVtbl->GetParent(adapter, &wvsg_IID_IDXGIFactory2,
                                    (void **)&factory);
  }
  if (SUCCEEDED(hr)) {
    ZeroMemory(&desc, sizeof(desc));
    desc.Width = (UINT)width;
    desc.Height = (UINT)height;
    desc.Format = DXGI_FORMAT_B8G8R8A8_UNORM;
    desc.SampleDesc.Count = 1;
    desc.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
    desc.BufferCount = 2;
    desc.Scaling = DXGI_SCALING_STRETCH;
    desc.SwapEffect = DXGI_SWAP_EFFECT_FLIP_SEQUENTIAL;
    desc.AlphaMode = DXGI_ALPHA_MODE_PREMULTIPLIED;
    hr = factory->lpVtbl->CreateSwapChainForComposition(
        factory, (IUnknown *)webview_sglass.device, &desc, NULL,
        &webview_sglass.swapchain);
  }
  if (SUCCEEDED(hr) &&
      SUCCEEDED(webview_sglass.device->lpVtbl->QueryInterface(
          webview_sglass.device, &wvsg_IID_IDXGIDevice1, (void **)&dxgi1))) {
    dxgi1->lpVtbl->SetMaximumFrameLatency(dxgi1, 1);
  }
  if (SUCCEEDED(hr)) {
    hr = webview_sglass_back_buffer();
  }
  WVSG_RELEASE(dxgi1);
  WVSG_RELEASE(factory);
  WVSG_RELEASE(adapter);
  WVSG_RELEASE(dxgi);
  if (FAILED(hr)) {
    return webview_sglass_fail("swapchain", hr);
  }
  webview_sglass.width = width;
  webview_sglass.height = height;
  return S_OK;
}

/* The window changed size: so does the swapchain. */
static void webview_sglass_resize(int width, int height) {
  if ((webview_sglass.swapchain == NULL) || (width < 1) || (height < 1) ||
      ((width == webview_sglass.width) && (height == webview_sglass.height))) {
    return;
  }
  WVSG_RELEASE(webview_sglass.back);
  webview_sglass.context->lpVtbl->OMSetRenderTargets(webview_sglass.context,
                                                     0, NULL, NULL);
  if (SUCCEEDED(webview_sglass.swapchain->lpVtbl->ResizeBuffers(
          webview_sglass.swapchain, 0, (UINT)width, (UINT)height,
          DXGI_FORMAT_UNKNOWN, 0)) &&
      SUCCEEDED(webview_sglass_back_buffer())) {
    webview_sglass.width = width;
    webview_sglass.height = height;
  }
}

/* ============================================================== drawing */

static void webview_sglass_pass(ID3D11RenderTargetView *target, int width,
                                int height, ID3D11PixelShader *shader,
                                ID3D11Buffer *constants,
                                ID3D11ShaderResourceView **views,
                                UINT view_count) {
  ID3D11DeviceContext *c = webview_sglass.context;
  D3D11_VIEWPORT viewport;
  viewport.TopLeftX = 0.0f;
  viewport.TopLeftY = 0.0f;
  viewport.Width = (float)width;
  viewport.Height = (float)height;
  viewport.MinDepth = 0.0f;
  viewport.MaxDepth = 1.0f;
  c->lpVtbl->OMSetRenderTargets(c, 1, &target, NULL);
  c->lpVtbl->RSSetViewports(c, 1, &viewport);
  c->lpVtbl->IASetInputLayout(c, NULL);
  c->lpVtbl->IASetPrimitiveTopology(c, D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
  c->lpVtbl->VSSetShader(c, webview_sglass.vertex, NULL, 0);
  c->lpVtbl->PSSetShader(c, shader, NULL, 0);
  c->lpVtbl->PSSetConstantBuffers(c, 0, 1, &constants);
  c->lpVtbl->PSSetSamplers(c, 0, 1, &webview_sglass.linear);
  c->lpVtbl->PSSetShaderResources(c, 0, view_count, views);
  c->lpVtbl->Draw(c, 3, 0);
  {
    /* let go of the inputs, so the next pass may draw into them */
    ID3D11ShaderResourceView *none[3] = {NULL, NULL, NULL};
    c->lpVtbl->PSSetShaderResources(c, 0, 3, none);
  }
}

/* sharp -> across -> soft: the blur, at the picture's own small size */
static void webview_sglass_blur_picture(void) {
  struct webview_sglass_blur_constants b;
  ID3D11DeviceContext *c = webview_sglass.context;
  float sigma = webview_sglass.blur /
                (float)((webview_sglass.scale > 0) ? webview_sglass.scale : 1);

  b.sigma = sigma;
  b.pad = 0.0f;
  b.step[0] = 1.0f / (float)webview_sglass.sharp.width;
  b.step[1] = 0.0f;
  c->lpVtbl->UpdateSubresource(c, (ID3D11Resource *)webview_sglass.blur_constants,
                               0, NULL, &b, 0, 0);
  webview_sglass_pass(webview_sglass.across.target, webview_sglass.across.width,
                      webview_sglass.across.height, webview_sglass.blurrer,
                      webview_sglass.blur_constants,
                      &webview_sglass.sharp.view, 1);
  b.step[0] = 0.0f;
  b.step[1] = 1.0f / (float)webview_sglass.sharp.height;
  c->lpVtbl->UpdateSubresource(c, (ID3D11Resource *)webview_sglass.blur_constants,
                               0, NULL, &b, 0, 0);
  webview_sglass_pass(webview_sglass.soft.target, webview_sglass.soft.width,
                      webview_sglass.soft.height, webview_sglass.blurrer,
                      webview_sglass.blur_constants,
                      &webview_sglass.across.view, 1);
  webview_sglass.soft_dirty = 0;
}

/* Draw the glass for the client area's corner at `at` (NULL: where it is
   now) and present it. `wait` waits for a free buffer, which a move must
   (see WHY IT DOES NOT SHAKE); everything else does not, and a draw the GPU
   has no room for is done at the next tick. Cheap either way: one
   full-window pass, plus the blur when the picture or its strength
   changed. */
static void webview_sglass_draw_at(const POINT *at, int wait) {
  ID3D11DeviceContext *c;
  ID3D11ShaderResourceView *views[3];
  LARGE_INTEGER now;
  POINT origin = {0, 0};
  UINT dpi;
  HRESULT hr;
  float clear[4] = {0.0f, 0.0f, 0.0f, 0.0f};

  if (!webview_sglass.on || (webview_sglass.swapchain == NULL) ||
      (webview_sglass.back == NULL)) {
    return;
  }
  c = webview_sglass.context;
  if ((webview_sglass.glass == NULL) || !webview_sglass.have_picture ||
      (webview_sglass.k.pane_count < 1.0f)) {
    /* nothing to show yet: a clear frame, so no old glass lingers */
    c->lpVtbl->ClearRenderTargetView(c, webview_sglass.back, clear);
  } else {
    if (webview_sglass.soft_dirty) {
      webview_sglass_blur_picture();
    }
    /* where the window is (or is about to be), against where the picture
       was taken */
    if (at != NULL) {
      origin = *at;
    } else {
      ClientToScreen(webview_sglass.window, &origin);
    }
    webview_sglass.drawn = origin;
    dpi = webview_window_dpi(webview_sglass.window);
    QueryPerformanceCounter(&now);
    webview_sglass.k.window[0] = (float)webview_sglass.width;
    webview_sglass.k.window[1] = (float)webview_sglass.height;
    webview_sglass.k.dpr = (float)dpi / 96.0f;
    webview_sglass.k.time =
        (float)((double)(now.QuadPart - webview_sglass.start.QuadPart) /
                (double)webview_sglass.frequency.QuadPart);
    webview_sglass.k.shift[0] = (float)(origin.x - webview_sglass.shot_x);
    webview_sglass.k.shift[1] = (float)(origin.y - webview_sglass.shot_y);
    webview_sglass.k.picture[0] =
        (float)(webview_sglass.sharp.width * webview_sglass.scale);
    webview_sglass.k.picture[1] =
        (float)(webview_sglass.sharp.height * webview_sglass.scale);
    webview_sglass.k.margin = (float)webview_sglass.margin;
    c->lpVtbl->UpdateSubresource(c, (ID3D11Resource *)webview_sglass.constants,
                                 0, NULL, &webview_sglass.k, 0, 0);
    views[0] = webview_sglass.sharp.view;
    views[1] = webview_sglass.soft.view;
    views[2] = webview_sglass.mask.view;
    webview_sglass_pass(webview_sglass.back, webview_sglass.width,
                        webview_sglass.height, webview_sglass.glass,
                        webview_sglass.constants, views, 3);
  }
  hr = webview_sglass.swapchain->lpVtbl->Present(
      webview_sglass.swapchain, 0, wait ? 0 : DXGI_PRESENT_DO_NOT_WAIT);
  webview_sglass.pending = (hr == DXGI_ERROR_WAS_STILL_DRAWING);
  if ((hr == DXGI_ERROR_DEVICE_REMOVED) || (hr == DXGI_ERROR_DEVICE_RESET)) {
    webview_sglass_fail("Present (the GPU went away)", hr);
    webview_sglass.on = 0;
  }
}

/* new pictures, settings, animation: never wait */
static void webview_sglass_draw(void) {
  webview_sglass_draw_at(NULL, 0);
}

/* ============================================ for wv_compositor.inl */

/* The swapchain as a composition brush, made the first time. The caller
   gets its own reference. */
static HRESULT webview_shader_glass_brush(wvcg_compositor *compositor,
                                          HWND window, int width, int height,
                                          wvcg_unknown **brush) {
  wvsg_interop *interop = NULL;
  wvcg_unknown *surface = NULL;
  wvcg_unknown *surface_brush = NULL;
  HRESULT hr;

  *brush = NULL;
  webview_sglass.window = window;
  if (webview_sglass.brush == NULL) {
    hr = webview_sglass_device();
    if (SUCCEEDED(hr)) {
      hr = webview_sglass_make_swapchain((width > 0) ? width : 1,
                                         (height > 0) ? height : 1);
    }
    if (SUCCEEDED(hr)) {
      hr = WVCG_QUERY(compositor, &wvsg_IID_ICompositorInterop, &interop);
    }
    if (SUCCEEDED(hr)) {
      hr = interop->v->CreateCompositionSurfaceForSwapChain(
          interop, (IUnknown *)webview_sglass.swapchain, &surface);
    }
    if (SUCCEEDED(hr)) {
      hr = compositor->v->CreateSurfaceBrushWithSurface(compositor, surface,
                                                        &surface_brush);
    }
    if (SUCCEEDED(hr)) {
      hr = WVCG_QUERY(surface_brush, &wvcg_IID_ICompositionBrush,
                      &webview_sglass.brush);
    }
    WVCG_RELEASE(surface_brush);
    WVCG_RELEASE(surface);
    WVCG_RELEASE(interop);
    if (FAILED(hr)) {
      return (webview_sglass.note[0] != '\0') ? hr
                 : webview_sglass_fail("shader glass surface", hr);
    }
  } else {
    webview_sglass_resize(width, height);
  }
  webview_sglass.on = 1;
  webview_sglass.brush->v->AddRef(webview_sglass.brush);
  *brush = webview_sglass.brush;
  webview_sglass_draw();
  return S_OK;
}

/* Let go of everything Direct3D. Back to nothing; the next brush starts
   over. */
static void webview_shader_glass_close(void) {
  webview_sglass.on = 0;
  webview_sglass.have_picture = 0;
  WVCG_RELEASE(webview_sglass.brush);
  webview_sglass_texture_free(&webview_sglass.sharp);
  webview_sglass_texture_free(&webview_sglass.across);
  webview_sglass_texture_free(&webview_sglass.soft);
  webview_sglass_texture_free(&webview_sglass.mask);
  WVSG_RELEASE(webview_sglass.back);
  WVSG_RELEASE(webview_sglass.swapchain);
  WVSG_RELEASE(webview_sglass.glass);
  WVSG_RELEASE(webview_sglass.blurrer);
  WVSG_RELEASE(webview_sglass.vertex);
  WVSG_RELEASE(webview_sglass.linear);
  WVSG_RELEASE(webview_sglass.constants);
  WVSG_RELEASE(webview_sglass.blur_constants);
  if (webview_sglass.context != NULL) {
    webview_sglass.context->lpVtbl->ClearState(webview_sglass.context);
  }
  WVSG_RELEASE(webview_sglass.context);
  WVSG_RELEASE(webview_sglass.device);
  free(webview_sglass.bgra);
  webview_sglass.bgra = NULL;
  webview_sglass.bgra_size = 0;
}

/* The panes, in window pixels, from webview_compositor_glass_rects(). */
static void webview_shader_glass_panes(const long (*rects)[5], int count) {
  int i;
  if (count > WEBVIEW_SGLASS_PANES) {
    count = WEBVIEW_SGLASS_PANES;
  }
  for (i = 0; i < count; i++) {
    webview_sglass.k.panes[i][0] = (float)rects[i][0];
    webview_sglass.k.panes[i][1] = (float)rects[i][1];
    webview_sglass.k.panes[i][2] = (float)rects[i][2];
    webview_sglass.k.panes[i][3] = (float)rects[i][3];
    webview_sglass.k.radii[i][0] = (float)rects[i][4];
  }
  webview_sglass.k.pane_count = (float)count;
  webview_sglass_draw();
}

/* ========================================== for wv_backdrop.inl, wv_window */

/* A new picture from the screen copy, RGB, `scale` times smaller than the
   screen, covering the client area and `margin` window pixels around it;
   the client area's corner was at shot_x, shot_y. Returns -1 when the glass
   is not drawn here, so the page gets the frame instead. */
static int webview_shader_glass_frame(const unsigned char *rgb, int width,
                                      int height, int scale, int margin,
                                      int shot_x, int shot_y) {
  size_t need = (size_t)width * height * 4;
  const unsigned char *from;
  unsigned char *to;
  size_t i;

  if (!webview_sglass.on || (webview_sglass.device == NULL)) {
    return -1;
  }
  if (FAILED(webview_sglass_texture_make(&webview_sglass.sharp, width, height,
                                         DXGI_FORMAT_B8G8R8A8_UNORM, 1)) ||
      FAILED(webview_sglass_texture_make(&webview_sglass.across, width,
                                         height, DXGI_FORMAT_B8G8R8A8_UNORM,
                                         0)) ||
      FAILED(webview_sglass_texture_make(&webview_sglass.soft, width, height,
                                         DXGI_FORMAT_B8G8R8A8_UNORM, 0))) {
    return 0; /* still ours: the page must not draw a second glass */
  }
  if (webview_sglass.bgra_size < need) {
    unsigned char *grown = (unsigned char *)realloc(webview_sglass.bgra, need);
    if (grown == NULL) {
      return 0;
    }
    webview_sglass.bgra = grown;
    webview_sglass.bgra_size = need;
  }
  from = rgb;
  to = webview_sglass.bgra;
  for (i = 0; i < (size_t)width * height; i++) {
    to[0] = from[2];
    to[1] = from[1];
    to[2] = from[0];
    to[3] = 255;
    from += 3;
    to += 4;
  }
  webview_sglass_upload(&webview_sglass.sharp, webview_sglass.bgra,
                        width * 4);
  webview_sglass.scale = (scale > 0) ? scale : 1;
  webview_sglass.margin = margin;
  webview_sglass.shot_x = shot_x;
  webview_sglass.shot_y = shot_y;
  webview_sglass.have_picture = 1;
  webview_sglass.soft_dirty = 1;
  webview_sglass_draw();
  return 0;
}

/* Every refresh of the display (and the backdrop's timer): animated
   shaders draw again, and a draw the GPU had no room for goes now. */
static void webview_shader_glass_tick(void) {
  if (webview_sglass.on && (webview_sglass.animate || webview_sglass.pending)) {
    webview_sglass_draw();
  }
}

/* The window is ABOUT to move its client area's corner to x, y: draw for
   there now, waiting for a buffer, and the move goes ahead after. This is
   the whole point - see WHY IT DOES NOT SHAKE at the top. */
static void webview_shader_glass_moving(int x, int y) {
  POINT at;
  if (!webview_sglass.on) {
    return;
  }
  at.x = x;
  at.y = y;
  webview_sglass_draw_at(&at, 1);
}

/* The window moved. Normally the glass was drawn for this position just
   before (webview_shader_glass_moving); only a move that came without one
   is drawn here. */
static void webview_shader_glass_moved(void) {
  POINT now = {0, 0};
  if (!webview_sglass.on) {
    return;
  }
  ClientToScreen(webview_sglass.window, &now);
  if ((now.x != webview_sglass.drawn.x) || (now.y != webview_sglass.drawn.y)) {
    webview_sglass_draw_at(NULL, 1);
  }
}

/* ============================================================ the public API */

WEBVIEW_API int webview_compositor_glass_shader(struct webview *w,
                                                const char *hlsl) {
  size_t prelude = sizeof(webview_sglass_prelude_hlsl) - 1;
  size_t body = (hlsl != NULL) ? strlen(hlsl) : 0;
  size_t epilogue = sizeof(webview_sglass_main_hlsl) - 1;
  char *source;
  ID3D11PixelShader *shader = NULL;
  HRESULT hr;

  (void)w;
  if (FAILED(webview_sglass_device())) {
    return -1;
  }
  source = (char *)malloc(prelude + body + epilogue + 1);
  if (source == NULL) {
    return -1;
  }
  memcpy(source, webview_sglass_prelude_hlsl, prelude);
  memcpy(source + prelude, hlsl, body);
  memcpy(source + prelude + body, webview_sglass_main_hlsl, epilogue + 1);
  hr = webview_sglass_pixel_shader(source, prelude + body + epilogue, &shader);
  free(source);
  if (FAILED(hr)) {
    return -1; /* the old shader stays, the note says why */
  }
  WVSG_RELEASE(webview_sglass.glass);
  webview_sglass.glass = shader;
  webview_sglass.note[0] = '\0';
  webview_sglass_draw();
  return 0;
}

WEBVIEW_API void webview_compositor_glass_param(struct webview *w, int index,
                                                float a, float b, float c,
                                                float d) {
  (void)w;
  if ((index < 0) || (index >= 16)) {
    return;
  }
  webview_sglass.k.params[index][0] = a;
  webview_sglass.k.params[index][1] = b;
  webview_sglass.k.params[index][2] = c;
  webview_sglass.k.params[index][3] = d;
  webview_sglass_draw();
}

WEBVIEW_API void webview_compositor_glass_animate(struct webview *w,
                                                  int animate) {
  (void)w;
  webview_sglass.animate = animate ? 1 : 0;
  webview_sglass_draw();
}

WEBVIEW_API void webview_compositor_glass_mask(struct webview *w,
                                               const unsigned char *gray,
                                               int width, int height) {
  (void)w;
  if ((webview_sglass.device == NULL) || (gray == NULL) || (width < 1) ||
      (height < 1) ||
      FAILED(webview_sglass_texture_make(&webview_sglass.mask, width, height,
                                         DXGI_FORMAT_R8_UNORM, 1))) {
    return;
  }
  webview_sglass_upload(&webview_sglass.mask, gray, width);
  webview_sglass_draw();
}

WEBVIEW_API float webview_compositor_glass_time(void) {
  LARGE_INTEGER now;
  if (webview_sglass.frequency.QuadPart == 0) {
    return 0.0f;
  }
  QueryPerformanceCounter(&now);
  return (float)((double)(now.QuadPart - webview_sglass.start.QuadPart) /
                 (double)webview_sglass.frequency.QuadPart);
}

/* the blur of soft_at(), in window pixels (webview_compositor_glass_set) */
static void webview_shader_glass_blur(float blur) {
  if (blur != webview_sglass.blur) {
    webview_sglass.blur = blur;
    webview_sglass.soft_dirty = 1;
    webview_sglass_draw();
  }
}

/* for the status line: "" or what went wrong last */
static const char *webview_shader_glass_note(void) {
  return webview_sglass.note;
}
