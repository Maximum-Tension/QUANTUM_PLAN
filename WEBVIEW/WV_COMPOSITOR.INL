/* ---------------------------------------------------------------------------
 * wv_compositor.inl - compositor glass: Windows draws it, at your strength
 *
 * The glass in wv_backdrop.inl is drawn by the page from a copy of the
 * screen. A copy is always a little late: it is taken, sent, uploaded and
 * blurred before it shows, so it trails a moving window by a frame or two.
 *
 * This glass is drawn by the compositor - the part of Windows that puts
 * every window on the screen (DWM). It reads what is behind the window in
 * the same pass that draws the window, so nothing can trail: it is exactly
 * as instant as Windows' own Acrylic. Unlike Acrylic, the blur strength,
 * the colour saturation and the brightness are yours.
 *
 *     w.window.transparent = WEBVIEW_WINDOW_ALPHA;   (before webview_init)
 *     webview_compositor_glass_start(&w, WEBVIEW_CGLASS_BACKDROP);
 *     webview_compositor_glass_set(&w, 12.0f, 1.4f, 1.0f);
 *     webview_compositor_glass_rects(&w, "40,40,320,200,16");
 *
 * The rects are where the glass goes, in window pixels, each with a corner
 * radius: "x,y,width,height,radius;x,y,...". Only the page knows where its
 * panels are, so the page sends them. examples/12_compositor_glass does it
 * in frontend/js/glass.js.
 *
 * HOW IT IS BUILT
 *   Windows.UI.Composition (the visual layer under Windows 10/11's own UI),
 *   driven from plain C through its COM function tables:
 *
 *     the window, with WS_CLIPCHILDREN off while the glass runs
 *      |-- DesktopWindowTarget, UNDER the window's children
 *      |    `-- one container visual
 *      |         |-- one sprite per glass rect, rounded by a clip
 *      |         `-- ...
 *      `-- the browser's child window, transparent where the page is
 *
 *     every sprite paints the same brush, a chain of Direct2D effects:
 *       what is behind --> gaussian blur --> saturation --> exposure
 *
 *   The browser draws over the sprites, so the page's own CSS - a tint, a
 *   border, a highlight - lands on top of the glass, as on a real pane.
 *
 *   Why WS_CLIPCHILDREN comes off: a window's visual tree is cut to the
 *   window's visible region, and with WS_CLIPCHILDREN that region leaves
 *   the children out. The browser covers the whole client area, so the
 *   glass would be cut away to nothing - every call succeeds and nothing
 *   shows. The window paints nothing itself, so nothing is lost without it.
 *   (A child window of its own under the browser was tried too: on Windows
 *   11 it does not show at all. WEBVIEW_CGLASS_LAYER_CHILD keeps it, for
 *   checking other builds.)
 *
 * TWO SOURCES
 *   WEBVIEW_CGLASS_BACKDROP  what is behind the pane, sharp. Blur 0 is clear
 *                            glass, and every strength above it is yours.
 *   WEBVIEW_CGLASS_HOST      Windows' own copy of what is behind the window,
 *                            the "host backdrop". Windows blurs that copy
 *                            itself, at a fixed strength, for privacy: your
 *                            blur adds to it and cannot go below it.
 *   WEBVIEW_CGLASS_TEST      see-through red, no effects: only shows that
 *                            the panes are there, where the page put them.
 *   WEBVIEW_CGLASS_SHADER    YOUR shader, over the screen copy of
 *                            wv_backdrop.inl, drawn with Direct3D into a
 *                            swapchain the compositor shows here - see
 *                            wv_shader_glass.inl.
 *
 * WHAT IT CANNOT DO
 *   No custom shaders. The compositor runs a fixed set of Direct2D effects
 *   (blur, saturation, exposure, colour matrix, blend...) and nothing else.
 *   The page cannot read the glass's pixels either: they never pass through
 *   the browser. A WebGL canvas can still draw ON the glass - light, grain,
 *   edges, anything that does not need the pixels behind - but bending what
 *   is behind (refraction) still needs the screen copy of wv_backdrop.inl.
 *
 * NEEDS
 *   Windows 10 1809 or newer (rounded corners: 1903), a window with
 *   per-pixel alpha (WEBVIEW_WINDOW_ALPHA) and a transparent page.
 *   Everything is loaded at run time, so the exe still starts on XP; there
 *   start() just says no. webview_compositor_glass_status() says which step
 *   failed and why.
 *
 * Included by webview.h. Not meant to be compiled on its own.
 * -------------------------------------------------------------------------*/

#include <math.h>
#include <stddef.h>

/* ============================================================ the interfaces
 *
 * Every object is a pointer to its table of functions (its vtable), and a
 * call is object->v->Method(object, ...). Only the slots this file calls
 * have a type. The others are placeholders, there so that every slot after
 * them lands where Windows put it. The orders are from the Windows SDK
 * headers and Microsoft's windows-rs. */

typedef const GUID *wvcg_iid;
typedef struct wvcg_hstring_ *wvcg_hstring; /* a WinRT string (HSTRING) */

typedef struct {
  float x;
  float y;
} wvcg_vector2;

typedef struct {
  float x;
  float y;
  float z;
} wvcg_vector3;

typedef struct {
  unsigned char a; /* Windows.UI.Color: alpha first */
  unsigned char r;
  unsigned char g;
  unsigned char b;
} wvcg_color;

typedef struct wvcg_unknown wvcg_unknown;
typedef struct wvcg_compositor wvcg_compositor;
typedef struct wvcg_compositor2 wvcg_compositor2;
typedef struct wvcg_compositor3 wvcg_compositor3;
typedef struct wvcg_compositor5 wvcg_compositor5;
typedef struct wvcg_compositor6 wvcg_compositor6;
typedef struct wvcg_desktop_interop wvcg_desktop_interop;
typedef struct wvcg_target wvcg_target;
typedef struct wvcg_visual wvcg_visual;
typedef struct wvcg_container wvcg_container;
typedef struct wvcg_collection wvcg_collection;
typedef struct wvcg_sprite wvcg_sprite;
typedef struct wvcg_effect_factory wvcg_effect_factory;
typedef struct wvcg_effect_brush wvcg_effect_brush;
typedef struct wvcg_parameters wvcg_parameters;
typedef struct wvcg_rounded wvcg_rounded;
typedef struct wvcg_values wvcg_values;

/* the three functions every COM object starts with */
#define WVCG_IUNKNOWN(T)                                                     \
  HRESULT(STDMETHODCALLTYPE * QueryInterface)(T *, wvcg_iid, void **);       \
  ULONG(STDMETHODCALLTYPE * AddRef)(T *);                                    \
  ULONG(STDMETHODCALLTYPE * Release)(T *)

/* ...and the three every WinRT object adds after them */
#define WVCG_IINSPECTABLE(T)                                                 \
  WVCG_IUNKNOWN(T);                                                          \
  void *GetIids;                                                             \
  void *GetRuntimeClassName;                                                 \
  void *GetTrustLevel

/* any object, when all we do is ask it for another interface or let go */
struct wvcg_unknown_vtbl {
  WVCG_IUNKNOWN(wvcg_unknown);
};
struct wvcg_unknown {
  const struct wvcg_unknown_vtbl *v;
};

/* Windows.UI.Composition.ICompositor */
struct wvcg_compositor_vtbl {
  WVCG_IINSPECTABLE(wvcg_compositor);
  void *CreateColorKeyFrameAnimation;
  void *CreateColorBrush;
  HRESULT(STDMETHODCALLTYPE *CreateColorBrushWithColor)(wvcg_compositor *,
                                                        wvcg_color,
                                                        wvcg_unknown **);
  HRESULT(STDMETHODCALLTYPE *CreateContainerVisual)(wvcg_compositor *,
                                                    wvcg_container **);
  void *CreateCubicBezierEasingFunction;
  HRESULT(STDMETHODCALLTYPE *CreateEffectFactory)(wvcg_compositor *,
                                                  void *effect,
                                                  wvcg_effect_factory **);
  void *CreateEffectFactoryWithProperties;
  void *CreateExpressionAnimation;
  void *CreateExpressionAnimationWithExpression;
  void *CreateInsetClip;
  void *CreateInsetClipWithInsets;
  void *CreateLinearEasingFunction;
  void *CreatePropertySet;
  void *CreateQuaternionKeyFrameAnimation;
  void *CreateScalarKeyFrameAnimation;
  void *CreateScopedBatch;
  HRESULT(STDMETHODCALLTYPE *CreateSpriteVisual)(wvcg_compositor *,
                                                 wvcg_sprite **);
  void *CreateSurfaceBrush;
  HRESULT(STDMETHODCALLTYPE *CreateSurfaceBrushWithSurface)(
      wvcg_compositor *, wvcg_unknown *surface, wvcg_unknown **brush);
  /* the rest is never called */
};
struct wvcg_compositor {
  const struct wvcg_compositor_vtbl *v;
};

/* ICompositor2 (Windows 10 1511): the sharp backdrop */
struct wvcg_compositor2_vtbl {
  WVCG_IINSPECTABLE(wvcg_compositor2);
  void *CreateAmbientLight;
  void *CreateAnimationGroup;
  HRESULT(STDMETHODCALLTYPE *CreateBackdropBrush)(wvcg_compositor2 *,
                                                  wvcg_unknown **);
};
struct wvcg_compositor2 {
  const struct wvcg_compositor2_vtbl *v;
};

/* ICompositor3 (Windows 10 1607): Windows' blurred host backdrop */
struct wvcg_compositor3_vtbl {
  WVCG_IINSPECTABLE(wvcg_compositor3);
  HRESULT(STDMETHODCALLTYPE *CreateHostBackdropBrush)(wvcg_compositor3 *,
                                                      wvcg_unknown **);
};
struct wvcg_compositor3 {
  const struct wvcg_compositor3_vtbl *v;
};

/* ICompositor5 (Windows 10 1809): the rounded rectangle */
struct wvcg_compositor5_vtbl {
  WVCG_IINSPECTABLE(wvcg_compositor5);
  void *Comment;
  void *SetComment;
  void *GlobalPlaybackRate;
  void *SetGlobalPlaybackRate;
  void *CreateBounceScalarAnimation;
  void *CreateBounceVector2Animation;
  void *CreateBounceVector3Animation;
  void *CreateContainerShape;
  void *CreateEllipseGeometry;
  void *CreateLineGeometry;
  void *CreatePathGeometry;
  void *CreatePathGeometryWithPath;
  void *CreatePathKeyFrameAnimation;
  void *CreateRectangleGeometry;
  HRESULT(STDMETHODCALLTYPE *CreateRoundedRectangleGeometry)(
      wvcg_compositor5 *, wvcg_rounded **);
};
struct wvcg_compositor5 {
  const struct wvcg_compositor5_vtbl *v;
};

/* ICompositor6 (Windows 10 1903): a clip cut by that rectangle */
struct wvcg_compositor6_vtbl {
  WVCG_IINSPECTABLE(wvcg_compositor6);
  void *CreateGeometricClip;
  HRESULT(STDMETHODCALLTYPE *CreateGeometricClipWithGeometry)(
      wvcg_compositor6 *, wvcg_unknown *geometry, wvcg_unknown **clip);
};
struct wvcg_compositor6 {
  const struct wvcg_compositor6_vtbl *v;
};

/* ICompositorDesktopInterop (Windows 10 1803): visuals on a plain HWND */
struct wvcg_desktop_interop_vtbl {
  WVCG_IUNKNOWN(wvcg_desktop_interop);
  HRESULT(STDMETHODCALLTYPE *CreateDesktopWindowTarget)(
      wvcg_desktop_interop *, HWND window, BOOL topmost, wvcg_unknown **);
};
struct wvcg_desktop_interop {
  const struct wvcg_desktop_interop_vtbl *v;
};

/* ICompositionTarget: holds the root visual */
struct wvcg_target_vtbl {
  WVCG_IINSPECTABLE(wvcg_target);
  void *Root;
  HRESULT(STDMETHODCALLTYPE *SetRoot)(wvcg_target *, wvcg_visual *);
};
struct wvcg_target {
  const struct wvcg_target_vtbl *v;
};

/* IVisual: place, size, clip, show */
struct wvcg_visual_vtbl {
  WVCG_IINSPECTABLE(wvcg_visual);
  void *AnchorPoint;
  void *SetAnchorPoint;
  void *BackfaceVisibility;
  void *SetBackfaceVisibility;
  void *BorderMode;
  void *SetBorderMode;
  void *CenterPoint;
  void *SetCenterPoint;
  void *Clip;
  HRESULT(STDMETHODCALLTYPE *SetClip)(wvcg_visual *, wvcg_unknown *clip);
  void *CompositeMode;
  void *SetCompositeMode;
  void *IsVisible;
  HRESULT(STDMETHODCALLTYPE *SetIsVisible)(wvcg_visual *,
                                           unsigned char visible);
  void *Offset;
  HRESULT(STDMETHODCALLTYPE *SetOffset)(wvcg_visual *, wvcg_vector3 offset);
  void *Opacity;
  void *SetOpacity;
  void *Orientation;
  void *SetOrientation;
  void *Parent;
  void *RotationAngle;
  void *SetRotationAngle;
  void *RotationAngleInDegrees;
  void *SetRotationAngleInDegrees;
  void *RotationAxis;
  void *SetRotationAxis;
  void *Scale;
  void *SetScale;
  void *Size;
  HRESULT(STDMETHODCALLTYPE *SetSize)(wvcg_visual *, wvcg_vector2 size);
};
struct wvcg_visual {
  const struct wvcg_visual_vtbl *v;
};

/* IContainerVisual: a visual with children */
struct wvcg_container_vtbl {
  WVCG_IINSPECTABLE(wvcg_container);
  HRESULT(STDMETHODCALLTYPE *Children)(wvcg_container *, wvcg_collection **);
};
struct wvcg_container {
  const struct wvcg_container_vtbl *v;
};

/* IVisualCollection: those children */
struct wvcg_collection_vtbl {
  WVCG_IINSPECTABLE(wvcg_collection);
  void *Count;
  void *InsertAbove;
  void *InsertAtBottom;
  HRESULT(STDMETHODCALLTYPE *InsertAtTop)(wvcg_collection *, wvcg_visual *);
  void *InsertBelow;
  void *Remove;
  HRESULT(STDMETHODCALLTYPE *RemoveAll)(wvcg_collection *);
};
struct wvcg_collection {
  const struct wvcg_collection_vtbl *v;
};

/* ISpriteVisual: a visual that paints a brush */
struct wvcg_sprite_vtbl {
  WVCG_IINSPECTABLE(wvcg_sprite);
  void *Brush;
  HRESULT(STDMETHODCALLTYPE *SetBrush)(wvcg_sprite *, wvcg_unknown *brush);
};
struct wvcg_sprite {
  const struct wvcg_sprite_vtbl *v;
};

/* ICompositionEffectFactory: an effect chain, compiled */
struct wvcg_effect_factory_vtbl {
  WVCG_IINSPECTABLE(wvcg_effect_factory);
  HRESULT(STDMETHODCALLTYPE *CreateBrush)(wvcg_effect_factory *,
                                          wvcg_effect_brush **);
  HRESULT(STDMETHODCALLTYPE *ExtendedError)(wvcg_effect_factory *,
                                            HRESULT *);
  HRESULT(STDMETHODCALLTYPE *LoadStatus)(wvcg_effect_factory *, int *);
};
struct wvcg_effect_factory {
  const struct wvcg_effect_factory_vtbl *v;
};

/* ICompositionEffectBrush: that chain as a brush, its input still open */
struct wvcg_effect_brush_vtbl {
  WVCG_IINSPECTABLE(wvcg_effect_brush);
  void *GetSourceParameter;
  HRESULT(STDMETHODCALLTYPE *SetSourceParameter)(wvcg_effect_brush *,
                                                 wvcg_hstring name,
                                                 wvcg_unknown *brush);
};
struct wvcg_effect_brush {
  const struct wvcg_effect_brush_vtbl *v;
};

/* ICompositionEffectSourceParameterFactory: names the open input */
struct wvcg_parameters_vtbl {
  WVCG_IINSPECTABLE(wvcg_parameters);
  HRESULT(STDMETHODCALLTYPE *Create)(wvcg_parameters *, wvcg_hstring name,
                                     wvcg_unknown **parameter);
};
struct wvcg_parameters {
  const struct wvcg_parameters_vtbl *v;
};

/* ICompositionRoundedRectangleGeometry */
struct wvcg_rounded_vtbl {
  WVCG_IINSPECTABLE(wvcg_rounded);
  void *CornerRadius;
  HRESULT(STDMETHODCALLTYPE *SetCornerRadius)(wvcg_rounded *, wvcg_vector2);
  void *Offset;
  void *SetOffset;
  void *Size;
  HRESULT(STDMETHODCALLTYPE *SetSize)(wvcg_rounded *, wvcg_vector2);
};
struct wvcg_rounded {
  const struct wvcg_rounded_vtbl *v;
};

/* Windows.Foundation.IPropertyValueStatics: boxes a number for WinRT */
struct wvcg_values_vtbl {
  WVCG_IINSPECTABLE(wvcg_values);
  void *CreateEmpty;
  void *CreateUInt8;
  void *CreateInt16;
  void *CreateUInt16;
  void *CreateInt32;
  HRESULT(STDMETHODCALLTYPE *CreateUInt32)(wvcg_values *, UINT32,
                                           wvcg_unknown **);
  void *CreateInt64;
  void *CreateUInt64;
  HRESULT(STDMETHODCALLTYPE *CreateSingle)(wvcg_values *, FLOAT,
                                           wvcg_unknown **);
};
struct wvcg_values {
  const struct wvcg_values_vtbl *v;
};

/* let go of any object, and forget it */
#define WVCG_RELEASE(object)                                                 \
  do {                                                                       \
    if ((object) != NULL) {                                                  \
      (object)->v->Release(object);                                          \
      (object) = NULL;                                                       \
    }                                                                        \
  } while (0)

/* ask any object for another of its interfaces */
#define WVCG_QUERY(object, iid, out)                                         \
  ((object)->v->QueryInterface((object), (iid), (void **)(out)))

/* ================================================================== the ids */

static const GUID wvcg_IID_IUnknown = {
    0x00000000, 0x0000, 0x0000, {0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46}};
static const GUID wvcg_IID_IInspectable = {
    0xAF86E2E0, 0xB12D, 0x4C6A, {0x9C, 0x5A, 0xD7, 0xAA, 0x65, 0x10, 0x1E, 0x90}};
static const GUID wvcg_IID_ICompositor = {
    0xB403CA50, 0x7F8C, 0x4E83, {0x98, 0x5F, 0xCC, 0x45, 0x06, 0x00, 0x36, 0xD8}};
static const GUID wvcg_IID_ICompositor2 = {
    0x735081DC, 0x5E24, 0x45DA, {0xA3, 0x8F, 0xE3, 0x2C, 0xC3, 0x49, 0xA9, 0xA0}};
static const GUID wvcg_IID_ICompositor3 = {
    0xC9DD8EF0, 0x6EB1, 0x4E3C, {0xA6, 0x58, 0x67, 0x5D, 0x9C, 0x64, 0xD4, 0xAB}};
static const GUID wvcg_IID_ICompositor5 = {
    0x48EA31AD, 0x7FCD, 0x4076, {0xA7, 0x9C, 0x90, 0xCC, 0x4B, 0x85, 0x2C, 0x9B}};
static const GUID wvcg_IID_ICompositor6 = {
    0x7A38B2BD, 0xCEC8, 0x4EEB, {0x83, 0x0F, 0xD8, 0xD0, 0x7A, 0xED, 0xEB, 0xC3}};
static const GUID wvcg_IID_ICompositorDesktopInterop = {
    0x29E691FA, 0x4567, 0x4DCA, {0xB3, 0x19, 0xD0, 0xF2, 0x07, 0xEB, 0x68, 0x07}};
static const GUID wvcg_IID_ICompositionTarget = {
    0xA1BEA8BA, 0xD726, 0x4663, {0x81, 0x29, 0x6B, 0x5E, 0x79, 0x27, 0xFF, 0xA6}};
static const GUID wvcg_IID_IVisual = {
    0x117E202D, 0xA859, 0x4C89, {0x87, 0x3B, 0xC2, 0xAA, 0x56, 0x67, 0x88, 0xE3}};
static const GUID wvcg_IID_ICompositionBrush = {
    0xAB0D7608, 0x30C0, 0x40E9, {0xB5, 0x68, 0xB6, 0x0A, 0x6B, 0xD1, 0xFB, 0x46}};
static const GUID wvcg_IID_ICompositionGeometry = {
    0xE985217C, 0x6A17, 0x4207, {0xAB, 0xD8, 0x5F, 0xD3, 0xDD, 0x61, 0x2A, 0x9D}};
static const GUID wvcg_IID_ICompositionClip = {
    0x1CCD2A52, 0xCFC7, 0x4ACE, {0x99, 0x83, 0x14, 0x6B, 0xB8, 0xEB, 0x6A, 0x3C}};
static const GUID wvcg_IID_ICompositionEffectSourceParameterFactory = {
    0xB3D9F276, 0xABA3, 0x4724, {0xAC, 0xF3, 0xD0, 0x39, 0x74, 0x64, 0xDB, 0x1C}};
static const GUID wvcg_IID_IGraphicsEffect = {
    0xCB51C0CE, 0x8FE6, 0x4636, {0xB2, 0x02, 0x86, 0x1F, 0xAA, 0x07, 0xD8, 0xF3}};
static const GUID wvcg_IID_IGraphicsEffectSource = {
    0x2D8F9DDC, 0x4339, 0x4EB9, {0x92, 0x16, 0xF9, 0xDE, 0xB7, 0x56, 0x58, 0xA2}};
static const GUID wvcg_IID_IGraphicsEffectD2D1Interop = {
    0x2FC57384, 0xA068, 0x44D7, {0xA3, 0x31, 0x30, 0x98, 0x2F, 0xCF, 0x71, 0x77}};
static const GUID wvcg_IID_IPropertyValue = {
    0x4BD682DD, 0x7554, 0x40E9, {0x9A, 0x9B, 0x82, 0x65, 0x4E, 0xDE, 0x7E, 0x62}};
static const GUID wvcg_IID_IPropertyValueStatics = {
    0x629BDBC8, 0xD932, 0x4FF4, {0x96, 0xB9, 0x8D, 0x96, 0xC5, 0xC1, 0xE8, 0x58}};

/* the three Direct2D effects of the chain */
static const GUID wvcg_CLSID_GaussianBlur = {
    0x1FEB6D69, 0x2FE6, 0x4AC9, {0x8C, 0x58, 0x1D, 0x7F, 0x93, 0xE7, 0xA6, 0xA5}};
static const GUID wvcg_CLSID_Saturation = {
    0x5CB2D9CF, 0x327D, 0x459F, {0xA0, 0xCE, 0x40, 0xC0, 0xB2, 0x08, 0x6B, 0xF7}};
static const GUID wvcg_CLSID_Exposure = {
    0xB56C8CFA, 0xF634, 0x41EE, {0xBE, 0xE0, 0xFF, 0xA6, 0x17, 0x10, 0x60, 0x04}};

static int wvcg_same_iid(wvcg_iid a, const GUID *b) {
  return memcmp(a, b, sizeof(GUID)) == 0;
}

/* ======================================================== loaded at run time
 *
 * combase.dll and CoreMessaging.dll only exist from Windows 8 and 10. A
 * plain import of either would stop the exe from starting on XP, so they
 * are found when glass is first asked for. */

typedef struct {
  DWORD size;         /* sizeof(wvcg_queue_options) */
  int thread_type;    /* 2 = DQTYPE_THREAD_CURRENT: this thread's loop */
  int apartment_type; /* 2 = DQTAT_COM_STA */
} wvcg_queue_options;

typedef HRESULT(WINAPI *wvcg_create_string_fn)(const WCHAR *, UINT32,
                                               wvcg_hstring *);
typedef HRESULT(WINAPI *wvcg_delete_string_fn)(wvcg_hstring);
typedef HRESULT(WINAPI *wvcg_activate_fn)(wvcg_hstring, wvcg_unknown **);
typedef HRESULT(WINAPI *wvcg_get_factory_fn)(wvcg_hstring, wvcg_iid,
                                             void **);
typedef HRESULT(WINAPI *wvcg_create_queue_fn)(wvcg_queue_options,
                                              wvcg_unknown **);

static wvcg_create_string_fn wvcg_create_string = NULL;
static wvcg_delete_string_fn wvcg_delete_string = NULL;
static wvcg_activate_fn wvcg_activate = NULL;
static wvcg_get_factory_fn wvcg_get_factory = NULL;
static wvcg_create_queue_fn wvcg_create_queue = NULL;

/* 1 when WinRT is there to use. The libraries stay loaded. */
static int webview_cglass_load(void) {
  static int tried = 0;
  HMODULE combase;
  HMODULE messaging;
  if (tried) {
    return wvcg_activate != NULL;
  }
  tried = 1;
  combase = LoadLibraryA("combase.dll");
  messaging = LoadLibraryA("CoreMessaging.dll");
  if ((combase == NULL) || (messaging == NULL)) {
    return 0;
  }
  wvcg_create_string = (wvcg_create_string_fn)(void *)GetProcAddress(
      combase, "WindowsCreateString");
  wvcg_delete_string = (wvcg_delete_string_fn)(void *)GetProcAddress(
      combase, "WindowsDeleteString");
  wvcg_get_factory = (wvcg_get_factory_fn)(void *)GetProcAddress(
      combase, "RoGetActivationFactory");
  wvcg_create_queue = (wvcg_create_queue_fn)(void *)GetProcAddress(
      messaging, "CreateDispatcherQueueController");
  wvcg_activate =
      (wvcg_activate_fn)(void *)GetProcAddress(combase, "RoActivateInstance");
  if ((wvcg_create_string == NULL) || (wvcg_delete_string == NULL) ||
      (wvcg_get_factory == NULL)) {
    wvcg_activate = NULL;
  }
  return wvcg_activate != NULL;
}

/* A WinRT string from a C one; free it with wvcg_free_string. */
static wvcg_hstring wvcg_string(const WCHAR *text) {
  wvcg_hstring string = NULL;
  wvcg_create_string(text, (UINT32)lstrlenW(text), &string);
  return string;
}

static void wvcg_free_string(wvcg_hstring string) {
  if (string != NULL) {
    wvcg_delete_string(string);
  }
}

/* new Windows.UI.Composition.Compositor(), and the like */
static HRESULT wvcg_new_object(const WCHAR *class_name, wvcg_unknown **out) {
  wvcg_hstring name = wvcg_string(class_name);
  HRESULT hr = wvcg_activate(name, out);
  wvcg_free_string(name);
  return hr;
}

/* a class's static side, e.g. PropertyValue.CreateSingle() */
static HRESULT wvcg_statics(const WCHAR *class_name, wvcg_iid iid,
                            void **out) {
  wvcg_hstring name = wvcg_string(class_name);
  HRESULT hr = wvcg_get_factory(name, iid, out);
  wvcg_free_string(name);
  return hr;
}

/* ================================================== the effects, written in C
 *
 * The compositor takes its effect chain as objects that implement
 * IGraphicsEffect. In a UWP app Win2D supplies them; a desktop app has no
 * Win2D, so here each step of the chain is one small object: which Direct2D
 * effect it is, its numbers, and the one input it reads.
 *
 * One object, two faces. The first is IGraphicsEffect, which also serves as
 * IGraphicsEffectSource (that one adds nothing to IInspectable), so an
 * effect can be the input of the next. The second face,
 * IGraphicsEffectD2D1Interop, is where the compositor reads the numbers. */

struct wvcg_effect;
struct wvcg_effect_interop;

struct wvcg_effect_vtbl {
  HRESULT(STDMETHODCALLTYPE *QueryInterface)(struct wvcg_effect *, wvcg_iid,
                                             void **);
  ULONG(STDMETHODCALLTYPE *AddRef)(struct wvcg_effect *);
  ULONG(STDMETHODCALLTYPE *Release)(struct wvcg_effect *);
  HRESULT(STDMETHODCALLTYPE *GetIids)(struct wvcg_effect *, ULONG *,
                                      GUID **);
  HRESULT(STDMETHODCALLTYPE *GetRuntimeClassName)(struct wvcg_effect *,
                                                  wvcg_hstring *);
  HRESULT(STDMETHODCALLTYPE *GetTrustLevel)(struct wvcg_effect *, int *);
  HRESULT(STDMETHODCALLTYPE *get_Name)(struct wvcg_effect *, wvcg_hstring *);
  HRESULT(STDMETHODCALLTYPE *put_Name)(struct wvcg_effect *, wvcg_hstring);
};

struct wvcg_effect_interop_vtbl {
  HRESULT(STDMETHODCALLTYPE *QueryInterface)(struct wvcg_effect_interop *,
                                             wvcg_iid, void **);
  ULONG(STDMETHODCALLTYPE *AddRef)(struct wvcg_effect_interop *);
  ULONG(STDMETHODCALLTYPE *Release)(struct wvcg_effect_interop *);
  HRESULT(STDMETHODCALLTYPE *GetEffectId)(struct wvcg_effect_interop *,
                                          GUID *);
  HRESULT(STDMETHODCALLTYPE *GetNamedPropertyMapping)(
      struct wvcg_effect_interop *, const WCHAR *name, UINT *index,
      int *mapping);
  HRESULT(STDMETHODCALLTYPE *GetPropertyCount)(struct wvcg_effect_interop *,
                                               UINT *);
  HRESULT(STDMETHODCALLTYPE *GetProperty)(struct wvcg_effect_interop *, UINT,
                                          void **value);
  HRESULT(STDMETHODCALLTYPE *GetSource)(struct wvcg_effect_interop *, UINT,
                                        void **source);
  HRESULT(STDMETHODCALLTYPE *GetSourceCount)(struct wvcg_effect_interop *,
                                             UINT *);
};

struct wvcg_effect_interop {
  const struct wvcg_effect_interop_vtbl *v;
};

struct wvcg_effect {
  const struct wvcg_effect_vtbl *v;  /* first face, and the identity */
  struct wvcg_effect_interop interop; /* second face */
  LONG refs;
  const GUID *id;       /* which Direct2D effect */
  const WCHAR *name;    /* "blur", "saturation", "exposure" */
  const WCHAR *setting; /* its first property's name, e.g. "BlurAmount" */
  float value;          /* ...and its value */
  int is_blur;          /* the blur has two more properties, see below */
  wvcg_unknown *input;  /* the effect before it, or the open input */
};

static struct wvcg_effect *wvcg_effect_from_interop(
    struct wvcg_effect_interop *face) {
  return (struct wvcg_effect *)((char *)face -
                                offsetof(struct wvcg_effect, interop));
}

/* Boxes numbers for GetProperty. Set while glass runs (see the state). */
static wvcg_values *wvcg_property_values = NULL;

/* --- the first face: IGraphicsEffect */

static HRESULT STDMETHODCALLTYPE wvcg_effect_query(struct wvcg_effect *self,
                                                   wvcg_iid iid, void **out) {
  if (out == NULL) {
    return E_POINTER;
  }
  if (wvcg_same_iid(iid, &wvcg_IID_IUnknown) ||
      wvcg_same_iid(iid, &wvcg_IID_IInspectable) ||
      wvcg_same_iid(iid, &wvcg_IID_IGraphicsEffect) ||
      wvcg_same_iid(iid, &wvcg_IID_IGraphicsEffectSource)) {
    *out = self;
  } else if (wvcg_same_iid(iid, &wvcg_IID_IGraphicsEffectD2D1Interop)) {
    *out = &self->interop;
  } else {
    *out = NULL;
    return E_NOINTERFACE;
  }
  InterlockedIncrement(&self->refs);
  return S_OK;
}

static ULONG STDMETHODCALLTYPE wvcg_effect_add_ref(struct wvcg_effect *self) {
  return (ULONG)InterlockedIncrement(&self->refs);
}

static ULONG STDMETHODCALLTYPE wvcg_effect_release(struct wvcg_effect *self) {
  LONG left = InterlockedDecrement(&self->refs);
  if (left == 0) {
    WVCG_RELEASE(self->input);
    free(self);
  }
  return (ULONG)left;
}

static HRESULT STDMETHODCALLTYPE wvcg_effect_iids(struct wvcg_effect *self,
                                                  ULONG *count, GUID **iids) {
  (void)self;
  *count = 0;
  *iids = NULL;
  return S_OK;
}

static HRESULT STDMETHODCALLTYPE
wvcg_effect_class_name(struct wvcg_effect *self, wvcg_hstring *name) {
  (void)self;
  *name = NULL; /* an empty string */
  return S_OK;
}

static HRESULT STDMETHODCALLTYPE wvcg_effect_trust(struct wvcg_effect *self,
                                                   int *level) {
  (void)self;
  *level = 0; /* BaseTrust */
  return S_OK;
}

static HRESULT STDMETHODCALLTYPE wvcg_effect_get_name(struct wvcg_effect *self,
                                                      wvcg_hstring *name) {
  *name = wvcg_string(self->name);
  return S_OK;
}

static HRESULT STDMETHODCALLTYPE wvcg_effect_put_name(struct wvcg_effect *self,
                                                      wvcg_hstring name) {
  (void)self;
  (void)name;
  return S_OK; /* the names are fixed */
}

static const struct wvcg_effect_vtbl wvcg_effect_vtable = {
    wvcg_effect_query,      wvcg_effect_add_ref, wvcg_effect_release,
    wvcg_effect_iids,       wvcg_effect_class_name, wvcg_effect_trust,
    wvcg_effect_get_name,   wvcg_effect_put_name};

/* --- the second face: IGraphicsEffectD2D1Interop */

static HRESULT STDMETHODCALLTYPE wvcg_interop_query(
    struct wvcg_effect_interop *face, wvcg_iid iid, void **out) {
  struct wvcg_effect *self = wvcg_effect_from_interop(face);
  return self->v->QueryInterface(self, iid, out);
}

static ULONG STDMETHODCALLTYPE
wvcg_interop_add_ref(struct wvcg_effect_interop *face) {
  struct wvcg_effect *self = wvcg_effect_from_interop(face);
  return self->v->AddRef(self);
}

static ULONG STDMETHODCALLTYPE
wvcg_interop_release(struct wvcg_effect_interop *face) {
  struct wvcg_effect *self = wvcg_effect_from_interop(face);
  return self->v->Release(self);
}

static HRESULT STDMETHODCALLTYPE
wvcg_interop_effect_id(struct wvcg_effect_interop *face, GUID *id) {
  *id = *wvcg_effect_from_interop(face)->id;
  return S_OK;
}

/* Only asked for animated properties, which this file does not use. */
static HRESULT STDMETHODCALLTYPE wvcg_interop_property_mapping(
    struct wvcg_effect_interop *face, const WCHAR *name, UINT *index,
    int *mapping) {
  struct wvcg_effect *self = wvcg_effect_from_interop(face);
  if ((name == NULL) || (lstrcmpiW(name, self->setting) != 0)) {
    return E_INVALIDARG;
  }
  *index = 0;
  *mapping = 1; /* GRAPHICS_EFFECT_PROPERTY_MAPPING_DIRECT */
  return S_OK;
}

static HRESULT STDMETHODCALLTYPE
wvcg_interop_property_count(struct wvcg_effect_interop *face, UINT *count) {
  *count = wvcg_effect_from_interop(face)->is_blur ? 3 : 1;
  return S_OK;
}

/* Property 0 is the effect's own number. The blur has two more:
     1  optimization: 1 = balanced, as Windows' own Acrylic uses
     2  border mode:  1 = hard. "Soft" fades the pane's edges to nothing,
                      because it blurs in the empty space around them. */
static HRESULT STDMETHODCALLTYPE wvcg_interop_property(
    struct wvcg_effect_interop *face, UINT index, void **value) {
  struct wvcg_effect *self = wvcg_effect_from_interop(face);
  wvcg_unknown *boxed = NULL;
  HRESULT hr;
  *value = NULL;
  if (wvcg_property_values == NULL) {
    return E_FAIL;
  }
  if (index == 0) {
    hr = wvcg_property_values->v->CreateSingle(wvcg_property_values,
                                               self->value, &boxed);
  } else if (self->is_blur && ((index == 1) || (index == 2))) {
    hr = wvcg_property_values->v->CreateUInt32(wvcg_property_values, 1,
                                               &boxed);
  } else {
    return E_INVALIDARG;
  }
  if (FAILED(hr)) {
    return hr;
  }
  hr = WVCG_QUERY(boxed, &wvcg_IID_IPropertyValue, value);
  WVCG_RELEASE(boxed);
  return hr;
}

static HRESULT STDMETHODCALLTYPE wvcg_interop_source(
    struct wvcg_effect_interop *face, UINT index, void **source) {
  struct wvcg_effect *self = wvcg_effect_from_interop(face);
  *source = NULL;
  if (index != 0) {
    return E_INVALIDARG;
  }
  return WVCG_QUERY(self->input, &wvcg_IID_IGraphicsEffectSource, source);
}

static HRESULT STDMETHODCALLTYPE
wvcg_interop_source_count(struct wvcg_effect_interop *face, UINT *count) {
  (void)face;
  *count = 1;
  return S_OK;
}

static const struct wvcg_effect_interop_vtbl wvcg_effect_interop_vtable = {
    wvcg_interop_query,          wvcg_interop_add_ref,
    wvcg_interop_release,        wvcg_interop_effect_id,
    wvcg_interop_property_mapping, wvcg_interop_property_count,
    wvcg_interop_property,       wvcg_interop_source,
    wvcg_interop_source_count};

/* One step of the chain. Takes over the caller's reference to `input`,
   even when it fails. */
static struct wvcg_effect *wvcg_effect_new(const GUID *id, const WCHAR *name,
                                           const WCHAR *setting, float value,
                                           int is_blur, wvcg_unknown *input) {
  struct wvcg_effect *effect;
  if (input == NULL) {
    return NULL;
  }
  effect = (struct wvcg_effect *)calloc(1, sizeof(*effect));
  if (effect == NULL) {
    WVCG_RELEASE(input);
    return NULL;
  }
  effect->v = &wvcg_effect_vtable;
  effect->interop.v = &wvcg_effect_interop_vtable;
  effect->refs = 1;
  effect->id = id;
  effect->name = name;
  effect->setting = setting;
  effect->value = value;
  effect->is_blur = is_blur;
  effect->input = input;
  return effect;
}

/* wv_shader_glass.inl, included after this file */
static HRESULT webview_shader_glass_brush(wvcg_compositor *compositor,
                                          HWND window, int width, int height,
                                          wvcg_unknown **brush);
static void webview_shader_glass_close(void);
static void webview_shader_glass_panes(const long (*rects)[5], int count);
static void webview_shader_glass_blur(float blur);
static void webview_shader_glass_moved(void);
static void webview_shader_glass_moving(int x, int y);
static const char *webview_shader_glass_note(void);

/* ================================================================= the state
 *
 * One window's glass at a time: the window the app made. The compositor and
 * the dispatcher queue are made once and kept - a thread can only have one
 * queue, so a second start() could not make another. */

struct webview_cglass_pane {
  wvcg_sprite *sprite;
  wvcg_visual *visual;  /* the same sprite, as a visual */
  wvcg_rounded *corners; /* NULL: square corners */
};

static struct {
  /* kept for the life of the thread */
  wvcg_unknown *queue;
  wvcg_compositor *compositor;
  wvcg_parameters *parameters;
  /* while glass is on */
  struct webview *w;
  int on;
  wvcg_target *target;
  wvcg_container *container;
  wvcg_visual *root;
  wvcg_collection *children;
  wvcg_unknown *brush; /* shared by every pane */
  int count;           /* panes showing */
  int permit;          /* 1 DWM attribute, 2 accent, 0 none */
  HWND layer_window;   /* WEBVIEW_CGLASS_LAYER_CHILD: the glass's window */
  int layer;           /* the layer in use while on */
  int unclipped;       /* WS_CLIPCHILDREN was taken off the main window */
  struct webview_cglass_pane panes[WEBVIEW_CGLASS_MAX];
} webview_cglass;

/* what the app asked for */
static int webview_cglass_source = WEBVIEW_CGLASS_BACKDROP;
static int webview_cglass_layer = WEBVIEW_CGLASS_LAYER_WINDOW;
static float webview_cglass_blur = 8.0f;
static float webview_cglass_saturation = 1.2f;
static float webview_cglass_brightness = 1.0f;
/* the saturation the compositor took: above 1 may be refused, see
   webview_cglass_factory() */
static float webview_cglass_saturation_used = 1.2f;

static char webview_cglass_status[720] = "off: not started";
static char webview_cglass_note[120] = "";

/* Note a failed step in the status line and the log. Returns hr. */
static HRESULT webview_cglass_fail(const char *step, HRESULT hr) {
  snprintf(webview_cglass_status, sizeof(webview_cglass_status),
           "%s %s failed (0x%08lX)%s%s",
           webview_cglass.on ? "on, but" : "off:", step, (unsigned long)hr,
           (webview_cglass_note[0] != '\0') ? "; " : "",
           webview_cglass_note);
  webview_print_log(webview_cglass_status);
  return FAILED(hr) ? hr : E_FAIL;
}

/* The status line while on: what runs, at what strength. */
static void webview_cglass_report(void) {
  snprintf(webview_cglass_status, sizeof(webview_cglass_status),
           "on: %s, blur %.1f, saturation %.2f, brightness %.2f, %d pane%s, "
           "%s corners, layer: %s, permission: %s%s%s",
           (webview_cglass_source == WEBVIEW_CGLASS_HOST)   ? "host backdrop "
                                                              "(Windows blurs "
                                                              "it first)"
           : (webview_cglass_source == WEBVIEW_CGLASS_TEST)   ? "test red"
           : (webview_cglass_source == WEBVIEW_CGLASS_SHADER) ? "your shader"
                                                              : "backdrop "
                                                                "(sharp)",
           webview_cglass_blur, webview_cglass_saturation_used,
           webview_cglass_brightness, webview_cglass.count,
           (webview_cglass.count == 1) ? "" : "s",
           (webview_cglass.panes[0].corners != NULL) ? "rounded" : "square",
           (webview_cglass.layer == WEBVIEW_CGLASS_LAYER_WINDOW)
               ? "the window, under its children"
           : (webview_cglass.layer == WEBVIEW_CGLASS_LAYER_OVER)
               ? "the window, over the page"
               : "a child window under the browser",
           (webview_cglass.permit == 1)   ? "DWM host backdrop"
           : (webview_cglass.permit == 2) ? "accent 5 (Windows 10)"
                                          : "none",
           (webview_cglass_note[0] != '\0') ? "; " : "", webview_cglass_note);
  if ((webview_cglass_source == WEBVIEW_CGLASS_SHADER) &&
      (webview_shader_glass_note()[0] != '\0')) {
    size_t used = strlen(webview_cglass_status);
    snprintf(webview_cglass_status + used,
             sizeof(webview_cglass_status) - used, "; %s",
             webview_shader_glass_note());
  }
}

/* ============================================================== the brush */

/* What is behind the pane, as a brush the effects can read. */
static HRESULT webview_cglass_backdrop(wvcg_unknown **out) {
  wvcg_compositor2 *compositor2 = NULL;
  wvcg_compositor3 *compositor3 = NULL;
  wvcg_unknown *backdrop = NULL;
  HRESULT hr;

  if (webview_cglass_source == WEBVIEW_CGLASS_HOST) {
    hr = WVCG_QUERY(webview_cglass.compositor, &wvcg_IID_ICompositor3,
                    &compositor3);
    if (SUCCEEDED(hr)) {
      hr = compositor3->v->CreateHostBackdropBrush(compositor3, &backdrop);
    }
    WVCG_RELEASE(compositor3);
  } else {
    hr = WVCG_QUERY(webview_cglass.compositor, &wvcg_IID_ICompositor2,
                    &compositor2);
    if (SUCCEEDED(hr)) {
      hr = compositor2->v->CreateBackdropBrush(compositor2, &backdrop);
    }
    WVCG_RELEASE(compositor2);
  }
  if (FAILED(hr)) {
    return hr;
  }
  hr = WVCG_QUERY(backdrop, &wvcg_IID_ICompositionBrush, out);
  WVCG_RELEASE(backdrop);
  return hr;
}

/* The chain, from the last step back to the open input:
     exposure <- saturation <- blur <- "backdrop"
   Brightness is a multiplier for people and stops of exposure for
   Direct2D: 2 is one stop brighter, 0.5 one stop darker. */
static struct wvcg_effect *webview_cglass_chain(float saturation) {
  wvcg_hstring name = wvcg_string(L"backdrop");
  wvcg_unknown *backdrop = NULL;
  struct wvcg_effect *blur;
  struct wvcg_effect *colour;
  float stops = (float)(log(webview_cglass_brightness) / log(2.0));

  if (stops < -2.0f) {
    stops = -2.0f;
  }
  if (stops > 2.0f) {
    stops = 2.0f;
  }
  webview_cglass.parameters->v->Create(webview_cglass.parameters, name,
                                       &backdrop);
  wvcg_free_string(name);
  blur = wvcg_effect_new(&wvcg_CLSID_GaussianBlur, L"blur", L"BlurAmount",
                         webview_cglass_blur, 1, backdrop);
  colour = wvcg_effect_new(&wvcg_CLSID_Saturation, L"saturation",
                           L"Saturation", saturation, 0,
                           (wvcg_unknown *)blur);
  return wvcg_effect_new(&wvcg_CLSID_Exposure, L"exposure", L"Exposure",
                         stops, 0, (wvcg_unknown *)colour);
}

/* Compile one chain. A failure inside the compositor shows as a load
   status, with the reason in ExtendedError. */
static HRESULT webview_cglass_compile(float saturation,
                                      wvcg_effect_factory **out) {
  struct wvcg_effect *chain = webview_cglass_chain(saturation);
  HRESULT hr;
  HRESULT why = E_FAIL;
  int status = 0;

  *out = NULL;
  if (chain == NULL) {
    return E_OUTOFMEMORY;
  }
  hr = webview_cglass.compositor->v->CreateEffectFactory(
      webview_cglass.compositor, chain, out);
  chain->v->Release(chain);
  if (FAILED(hr)) {
    return hr;
  }
  (*out)->v->LoadStatus(*out, &status);
  if ((status != 0) && (status != 2)) { /* not Success, not Pending */
    (*out)->v->ExtendedError(*out, &why);
    WVCG_RELEASE(*out);
    return FAILED(why) ? why : E_FAIL;
  }
  return S_OK;
}

/* Direct2D documents saturation from 0 (grey) to 1 (as it is). Above 1 is
   more colourful than life, which glass usually wants; if this Windows
   refuses it, fall back to 1 and say so. */
static HRESULT webview_cglass_factory(wvcg_effect_factory **out) {
  HRESULT hr = webview_cglass_compile(webview_cglass_saturation, out);
  webview_cglass_saturation_used = webview_cglass_saturation;
  if (FAILED(hr) && (webview_cglass_saturation > 1.0f)) {
    hr = webview_cglass_compile(1.0f, out);
    if (SUCCEEDED(hr)) {
      webview_cglass_saturation_used = 1.0f;
      snprintf(webview_cglass_note, sizeof(webview_cglass_note),
               "saturation above 1 refused here, using 1");
    }
  }
  return hr;
}

/* Hand a new brush to every pane, and let go of the old one. */
static void webview_cglass_use_brush(wvcg_unknown *brush) {
  int i;
  for (i = 0; i < WEBVIEW_CGLASS_MAX; i++) {
    if (webview_cglass.panes[i].sprite != NULL) {
      webview_cglass.panes[i].sprite->v->SetBrush(
          webview_cglass.panes[i].sprite, brush);
    }
  }
  WVCG_RELEASE(webview_cglass.brush);
  webview_cglass.brush = brush;
}

/* WEBVIEW_CGLASS_TEST: a plain see-through red, no backdrop, no effects. If
   this does not show either, the panes are not on the screen at all - the
   question is then where the visuals live, not what they paint. */
static HRESULT webview_cglass_test_brush(void) {
  wvcg_color red;
  wvcg_unknown *colour = NULL;
  wvcg_unknown *brush = NULL;
  HRESULT hr;

  red.a = 170;
  red.r = 255;
  red.g = 24;
  red.b = 48;
  hr = webview_cglass.compositor->v->CreateColorBrushWithColor(
      webview_cglass.compositor, red, &colour);
  if (SUCCEEDED(hr)) {
    hr = WVCG_QUERY(colour, &wvcg_IID_ICompositionBrush, &brush);
  }
  WVCG_RELEASE(colour);
  if (FAILED(hr)) {
    return webview_cglass_fail("test brush", hr);
  }
  webview_cglass_use_brush(brush);
  return S_OK;
}

/* WEBVIEW_CGLASS_SHADER: one sprite over the whole client area, painting a
   swapchain the shader draws into (wv_shader_glass.inl). The panes go to
   the shader, which rounds their corners itself. */
static void webview_cglass_shader_sprite(void);

static HRESULT webview_cglass_shader_brush(void) {
  RECT client = {0, 0, 0, 0};
  wvcg_unknown *brush = NULL;
  HRESULT hr;

  if ((webview_cglass.w == NULL) || (webview_cglass.w->priv.hwnd == NULL)) {
    return webview_cglass_fail("shader glass: no window", E_INVALIDARG);
  }
  GetClientRect(webview_cglass.w->priv.hwnd, &client);
  webview_shader_glass_blur(webview_cglass_blur);
  hr = webview_shader_glass_brush(webview_cglass.compositor,
                                  webview_cglass.w->priv.hwnd, client.right,
                                  client.bottom, &brush);
  if (FAILED(hr)) {
    return webview_cglass_fail("shader glass", hr);
  }
  webview_cglass_use_brush(brush);
  webview_cglass_shader_sprite();
  return S_OK;
}

/* Build the brush from the current settings and hand it to every pane.
   The old brush stays until the new one is ready, so a failed rebuild
   leaves the glass as it was. */
static HRESULT webview_cglass_build_brush(void) {
  wvcg_unknown *backdrop = NULL;
  wvcg_effect_factory *factory = NULL;
  wvcg_effect_brush *effect = NULL;
  wvcg_unknown *brush = NULL;
  wvcg_hstring name;
  HRESULT hr;

  if (webview_cglass_source == WEBVIEW_CGLASS_SHADER) {
    return webview_cglass_shader_brush();
  }
  webview_shader_glass_close(); /* left the shader: let Direct3D go */
  if (webview_cglass_source == WEBVIEW_CGLASS_TEST) {
    return webview_cglass_test_brush();
  }
  hr = webview_cglass_backdrop(&backdrop);
  if (FAILED(hr)) {
    return webview_cglass_fail((webview_cglass_source == WEBVIEW_CGLASS_HOST)
                                   ? "host backdrop brush"
                                   : "backdrop brush",
                               hr);
  }
  hr = webview_cglass_factory(&factory);
  if (FAILED(hr)) {
    WVCG_RELEASE(backdrop);
    return webview_cglass_fail("effect chain", hr);
  }
  hr = factory->v->CreateBrush(factory, &effect);
  WVCG_RELEASE(factory);
  if (SUCCEEDED(hr)) {
    name = wvcg_string(L"backdrop");
    hr = effect->v->SetSourceParameter(effect, name, backdrop);
    wvcg_free_string(name);
  }
  if (SUCCEEDED(hr)) {
    hr = WVCG_QUERY(effect, &wvcg_IID_ICompositionBrush, &brush);
  }
  WVCG_RELEASE(effect);
  WVCG_RELEASE(backdrop);
  if (FAILED(hr)) {
    return webview_cglass_fail("effect brush", hr);
  }
  webview_cglass_use_brush(brush);
  return S_OK;
}

/* ============================================================== the panes */

/* Round a pane's corners with a clip: a rounded rectangle (1809) cut out
   by a geometric clip (1903). Before that the corners stay square. */
static void webview_cglass_round(struct webview_cglass_pane *pane) {
  wvcg_compositor5 *compositor5 = NULL;
  wvcg_compositor6 *compositor6 = NULL;
  wvcg_unknown *geometry = NULL;
  wvcg_unknown *clip = NULL;
  wvcg_unknown *clip_face = NULL;
  HRESULT hr;

  hr = WVCG_QUERY(webview_cglass.compositor, &wvcg_IID_ICompositor5,
                  &compositor5);
  if (SUCCEEDED(hr)) {
    hr = WVCG_QUERY(webview_cglass.compositor, &wvcg_IID_ICompositor6,
                    &compositor6);
  }
  if (SUCCEEDED(hr)) {
    hr = compositor5->v->CreateRoundedRectangleGeometry(compositor5,
                                                        &pane->corners);
  }
  if (SUCCEEDED(hr)) {
    hr = WVCG_QUERY(pane->corners, &wvcg_IID_ICompositionGeometry,
                    &geometry);
  }
  if (SUCCEEDED(hr)) {
    hr = compositor6->v->CreateGeometricClipWithGeometry(compositor6,
                                                         geometry, &clip);
  }
  if (SUCCEEDED(hr)) {
    hr = WVCG_QUERY(clip, &wvcg_IID_ICompositionClip, &clip_face);
  }
  if (SUCCEEDED(hr)) {
    hr = pane->visual->v->SetClip(pane->visual, clip_face);
  }
  if (FAILED(hr)) {
    WVCG_RELEASE(pane->corners);
  }
  WVCG_RELEASE(clip_face);
  WVCG_RELEASE(clip);
  WVCG_RELEASE(geometry);
  WVCG_RELEASE(compositor6);
  WVCG_RELEASE(compositor5);
}

/* A new pane: a sprite painting the shared brush, on top of the others. */
static HRESULT webview_cglass_new_pane(struct webview_cglass_pane *pane) {
  HRESULT hr = webview_cglass.compositor->v->CreateSpriteVisual(
      webview_cglass.compositor, &pane->sprite);
  if (SUCCEEDED(hr)) {
    hr = WVCG_QUERY(pane->sprite, &wvcg_IID_IVisual, &pane->visual);
  }
  if (SUCCEEDED(hr)) {
    hr = pane->sprite->v->SetBrush(pane->sprite, webview_cglass.brush);
  }
  if (SUCCEEDED(hr)) {
    webview_cglass_round(pane);
    hr = webview_cglass.children->v->InsertAtTop(webview_cglass.children,
                                                 pane->visual);
  }
  if (FAILED(hr)) {
    WVCG_RELEASE(pane->corners);
    WVCG_RELEASE(pane->visual);
    WVCG_RELEASE(pane->sprite);
    webview_cglass_fail("pane", hr);
  }
  return hr;
}

/* Put a pane at x, y with a size and a corner radius, in window pixels. */
static void webview_cglass_place(struct webview_cglass_pane *pane, long x,
                                 long y, long width, long height,
                                 long radius) {
  wvcg_vector3 offset;
  wvcg_vector2 size;
  wvcg_vector2 corner;
  long most = ((width < height) ? width : height) / 2;

  offset.x = (float)x;
  offset.y = (float)y;
  offset.z = 0.0f;
  size.x = (float)width;
  size.y = (float)height;
  corner.x = (float)((radius < 0) ? 0 : (radius > most) ? most : radius);
  corner.y = corner.x;
  pane->visual->v->SetOffset(pane->visual, offset);
  pane->visual->v->SetSize(pane->visual, size);
  if (pane->corners != NULL) {
    pane->corners->v->SetSize(pane->corners, size);
    pane->corners->v->SetCornerRadius(pane->corners, corner);
  }
  pane->visual->v->SetIsVisible(pane->visual, 1);
}

/* WEBVIEW_CGLASS_SHADER: pane 0 is one sprite the size of the client
   area, square; the shader draws the panes inside it. */
static void webview_cglass_shader_sprite(void) {
  RECT client = {0, 0, 0, 0};
  struct webview_cglass_pane *sheet = &webview_cglass.panes[0];
  int i;

  if ((webview_cglass.w == NULL) || (webview_cglass.children == NULL)) {
    return;
  }
  GetClientRect(webview_cglass.w->priv.hwnd, &client);
  if ((sheet->visual == NULL) && FAILED(webview_cglass_new_pane(sheet))) {
    return;
  }
  webview_cglass_place(sheet, 0, 0, client.right, client.bottom, 0);
  for (i = 1; i < WEBVIEW_CGLASS_MAX; i++) {
    if (webview_cglass.panes[i].visual != NULL) {
      webview_cglass.panes[i].visual->v->SetIsVisible(
          webview_cglass.panes[i].visual, 0);
    }
  }
}

/* ========================================================== start and stop */

/* Windows hands a window its host backdrop only when asked: DWM attribute
   17 on Windows 11, accent state 5 on Windows 10 (undocumented). The sharp
   backdrop asks too, because some builds only fill it for such windows. */
static void webview_cglass_permission(HWND hwnd, int on) {
  if (on) {
    if (SUCCEEDED(webview_glass_attr(hwnd, 17, 1))) {
      webview_cglass.permit = 1;
    } else if (webview_glass_accent(hwnd, 5) == 0) {
      webview_cglass.permit = 2;
    }
    return;
  }
  if (webview_cglass.permit == 1) {
    webview_glass_attr(hwnd, 17, 0);
  } else if (webview_cglass.permit == 2) {
    webview_glass_accent(hwnd, 0);
  }
  webview_cglass.permit = 0;
}

/* The compositor and what it needs, once per thread. */
static HRESULT webview_cglass_runtime(void) {
  wvcg_queue_options options;
  wvcg_unknown *object = NULL;
  HRESULT hr;

  /* The compositor runs on a DispatcherQueue. This one rides on the
     thread's own message loop, which webview_loop() already pumps. */
  if ((webview_cglass.queue == NULL) && (wvcg_create_queue != NULL)) {
    options.size = sizeof(wvcg_queue_options);
    options.thread_type = 2;
    options.apartment_type = 2;
    hr = wvcg_create_queue(options, &webview_cglass.queue);
    if (FAILED(hr)) {
      snprintf(webview_cglass_note, sizeof(webview_cglass_note),
               "DispatcherQueue 0x%08lX", (unsigned long)hr);
    }
  }
  /* each piece only once, so a start that failed half way can be retried */
  if (webview_cglass.compositor == NULL) {
    hr = wvcg_new_object(L"Windows.UI.Composition.Compositor", &object);
    if (FAILED(hr)) {
      return webview_cglass_fail("Compositor", hr);
    }
    hr = WVCG_QUERY(object, &wvcg_IID_ICompositor,
                    &webview_cglass.compositor);
    WVCG_RELEASE(object);
    if (FAILED(hr)) {
      return webview_cglass_fail("ICompositor", hr);
    }
  }
  if (wvcg_property_values == NULL) {
    hr = wvcg_statics(L"Windows.Foundation.PropertyValue",
                      &wvcg_IID_IPropertyValueStatics,
                      (void **)&wvcg_property_values);
    if (FAILED(hr)) {
      return webview_cglass_fail("PropertyValue", hr);
    }
  }
  if (webview_cglass.parameters == NULL) {
    hr = wvcg_statics(
        L"Windows.UI.Composition.CompositionEffectSourceParameter",
        &wvcg_IID_ICompositionEffectSourceParameterFactory,
        (void **)&webview_cglass.parameters);
    if (FAILED(hr)) {
      return webview_cglass_fail("CompositionEffectSourceParameter", hr);
    }
  }
  return S_OK;
}

/* ------------------------------------------------------- the glass layer
 *
 * A child window that only holds the glass's visual tree: no pixels of its
 * own (WS_EX_NOREDIRECTIONBITMAP), no mouse (HTTRANSPARENT passes clicks on
 * to the window), no focus (WS_DISABLED), at the bottom of the children so
 * the browser is over it, and no WS_CLIPSIBLINGS so the browser does not
 * cut it away. */

#ifndef WS_EX_NOREDIRECTIONBITMAP
#define WS_EX_NOREDIRECTIONBITMAP 0x00200000L
#endif

static LRESULT CALLBACK webview_cglass_layer_proc(HWND hwnd, UINT msg,
                                                  WPARAM wp, LPARAM lp) {
  switch (msg) {
  case WM_NCHITTEST:
    return HTTRANSPARENT;
  case WM_ERASEBKGND:
    return 1;
  case WM_PAINT:
    ValidateRect(hwnd, NULL);
    return 0;
  }
  return DefWindowProcW(hwnd, msg, wp, lp);
}

/* the layer exactly over the client area, under every other child */
static void webview_cglass_layer_fit(HWND parent) {
  RECT client;
  if (webview_cglass.layer_window == NULL) {
    return;
  }
  GetClientRect(parent, &client);
  SetWindowPos(webview_cglass.layer_window, HWND_BOTTOM, 0, 0, client.right,
               client.bottom, SWP_NOACTIVATE | SWP_NOOWNERZORDER);
}

static HWND webview_cglass_layer_open(HWND parent) {
  static int registered = 0;
  WNDCLASSW type;
  if (!registered) {
    ZeroMemory(&type, sizeof(type));
    type.lpfnWndProc = webview_cglass_layer_proc;
    type.hInstance = GetModuleHandleW(NULL);
    type.lpszClassName = L"WebviewCompositorGlass";
    registered = (RegisterClassW(&type) != 0) ||
                 (GetLastError() == ERROR_CLASS_ALREADY_EXISTS);
  }
  webview_cglass.layer_window = CreateWindowExW(
      WS_EX_NOREDIRECTIONBITMAP, L"WebviewCompositorGlass", NULL,
      WS_CHILD | WS_VISIBLE | WS_DISABLED, 0, 0, 0, 0, parent, NULL,
      GetModuleHandleW(NULL), NULL);
  webview_cglass_layer_fit(parent);
  return webview_cglass.layer_window;
}

/* Where the visual tree goes, by webview_cglass_layer:
     WINDOW  the window itself, under its children; WS_CLIPCHILDREN comes
             off while it runs, or the children would cut it away
                                                            (the default)
     CHILD   the glass layer above, under the browser: does not show on
             Windows 11, kept for checking other builds
     OVER    the window itself over its children: covers the page, a test */
static HRESULT webview_cglass_attach(HWND hwnd) {
  wvcg_desktop_interop *interop = NULL;
  wvcg_unknown *desktop_target = NULL;
  HWND target_window = hwnd;
  BOOL over = FALSE;
  LONG_PTR style;
  HRESULT hr;

  webview_cglass.layer = webview_cglass_layer;
  if (webview_cglass.layer == WEBVIEW_CGLASS_LAYER_CHILD) {
    target_window = webview_cglass_layer_open(hwnd);
    if (target_window == NULL) {
      return webview_cglass_fail("glass layer window",
                                 HRESULT_FROM_WIN32(GetLastError()));
    }
  } else if (webview_cglass.layer == WEBVIEW_CGLASS_LAYER_WINDOW) {
    style = GetWindowLongPtr(hwnd, GWL_STYLE);
    if (style & WS_CLIPCHILDREN) {
      SetWindowLongPtr(hwnd, GWL_STYLE, style & ~(LONG_PTR)WS_CLIPCHILDREN);
      webview_cglass.unclipped = 1;
    }
  } else {
    over = TRUE;
  }

  hr = WVCG_QUERY(webview_cglass.compositor,
                  &wvcg_IID_ICompositorDesktopInterop, &interop);
  if (FAILED(hr)) {
    return webview_cglass_fail("desktop interop (Windows 10 1803+)", hr);
  }
  hr = interop->v->CreateDesktopWindowTarget(interop, target_window, over,
                                             &desktop_target);
  WVCG_RELEASE(interop);
  if (FAILED(hr)) {
    return webview_cglass_fail("window target", hr);
  }
  hr = WVCG_QUERY(desktop_target, &wvcg_IID_ICompositionTarget,
                  &webview_cglass.target);
  WVCG_RELEASE(desktop_target);
  if (SUCCEEDED(hr)) {
    hr = webview_cglass.compositor->v->CreateContainerVisual(
        webview_cglass.compositor, &webview_cglass.container);
  }
  if (SUCCEEDED(hr)) {
    hr = WVCG_QUERY(webview_cglass.container, &wvcg_IID_IVisual,
                    &webview_cglass.root);
  }
  if (SUCCEEDED(hr)) {
    hr = webview_cglass.target->v->SetRoot(webview_cglass.target,
                                           webview_cglass.root);
  }
  if (SUCCEEDED(hr)) {
    hr = webview_cglass.container->v->Children(webview_cglass.container,
                                               &webview_cglass.children);
  }
  if (FAILED(hr)) {
    return webview_cglass_fail("visual tree", hr);
  }
  return S_OK;
}

/* Take everything off the window. The compositor stays for next time. */
static void webview_cglass_detach(int window_alive) {
  int i;
  for (i = 0; i < WEBVIEW_CGLASS_MAX; i++) {
    WVCG_RELEASE(webview_cglass.panes[i].corners);
    WVCG_RELEASE(webview_cglass.panes[i].visual);
    WVCG_RELEASE(webview_cglass.panes[i].sprite);
  }
  if (webview_cglass.children != NULL) {
    webview_cglass.children->v->RemoveAll(webview_cglass.children);
  }
  if (webview_cglass.target != NULL) {
    webview_cglass.target->v->SetRoot(webview_cglass.target, NULL);
  }
  WVCG_RELEASE(webview_cglass.children);
  WVCG_RELEASE(webview_cglass.root);
  WVCG_RELEASE(webview_cglass.container);
  WVCG_RELEASE(webview_cglass.target);
  WVCG_RELEASE(webview_cglass.brush);
  webview_shader_glass_close();
  if (webview_cglass.layer_window != NULL) {
    DestroyWindow(webview_cglass.layer_window);
    webview_cglass.layer_window = NULL;
  }
  if (window_alive && (webview_cglass.w != NULL)) {
    webview_cglass_permission(webview_cglass.w->priv.hwnd, 0);
    if (webview_cglass.unclipped) {
      HWND hwnd = webview_cglass.w->priv.hwnd;
      SetWindowLongPtr(hwnd, GWL_STYLE,
                       GetWindowLongPtr(hwnd, GWL_STYLE) | WS_CLIPCHILDREN);
    }
  }
  webview_cglass.unclipped = 0;
  webview_cglass.permit = 0;
  webview_cglass.count = 0;
  webview_cglass.on = 0;
  webview_cglass.w = NULL;
}

/* ============================================================ the public API */

WEBVIEW_API int webview_compositor_glass_start(struct webview *w,
                                               int source) {
  HRESULT hr;

  webview_cglass_source = ((source == WEBVIEW_CGLASS_HOST) ||
                           (source == WEBVIEW_CGLASS_TEST) ||
                           (source == WEBVIEW_CGLASS_SHADER))
                              ? source
                              : WEBVIEW_CGLASS_BACKDROP;
  webview_cglass_note[0] = '\0';
  if (webview_cglass.on) {
    /* running already: a new source is a new brush, nothing more */
    if (FAILED(webview_cglass_build_brush())) {
      return -1;
    }
    webview_cglass_report();
    return 0;
  }
  if ((w == NULL) || (w->priv.hwnd == NULL)) {
    webview_cglass_fail("start: no window", E_INVALIDARG);
    return -1;
  }
  if (!webview_cglass_load()) {
    snprintf(webview_cglass_status, sizeof(webview_cglass_status),
             "off: needs Windows 10 1809 or newer "
             "(no Windows.UI.Composition here)");
    webview_print_log(webview_cglass_status);
    return -1;
  }
  hr = webview_cglass_runtime();
  if (SUCCEEDED(hr)) {
    webview_cglass.w = w;
    hr = webview_cglass_attach(w->priv.hwnd);
  }
  if (SUCCEEDED(hr)) {
    webview_cglass_permission(w->priv.hwnd, 1);
    hr = webview_cglass_build_brush();
  }
  if (FAILED(hr)) {
    webview_cglass_detach(1);
    return -1;
  }
  webview_cglass.on = 1;
  webview_cglass_report();
  webview_print_log(webview_cglass_status);
  return 0;
}

WEBVIEW_API void webview_compositor_glass_stop(struct webview *w) {
  (void)w;
  if (!webview_cglass.on) {
    return;
  }
  webview_cglass_detach(1);
  snprintf(webview_cglass_status, sizeof(webview_cglass_status),
           "off: stopped");
}

WEBVIEW_API int webview_compositor_glass_set(struct webview *w, float blur,
                                             float saturation,
                                             float brightness) {
  (void)w;
  blur = (blur < 0.0f) ? 0.0f : (blur > 100.0f) ? 100.0f : blur;
  saturation = (saturation < 0.0f)   ? 0.0f
               : (saturation > 3.0f) ? 3.0f
                                     : saturation;
  brightness = (brightness < 0.25f)  ? 0.25f
               : (brightness > 4.0f) ? 4.0f
                                     : brightness;
  if ((blur == webview_cglass_blur) &&
      (saturation == webview_cglass_saturation) &&
      (brightness == webview_cglass_brightness)) {
    return 0;
  }
  webview_cglass_blur = blur;
  webview_cglass_saturation = saturation;
  webview_cglass_brightness = brightness;
  if (!webview_cglass.on) {
    return 0; /* start() uses them */
  }
  if (webview_cglass_source == WEBVIEW_CGLASS_SHADER) {
    webview_shader_glass_blur(blur); /* the shader does the rest itself */
    webview_cglass_report();
    return 0;
  }
  webview_cglass_note[0] = '\0';
  if (FAILED(webview_cglass_build_brush())) {
    return -1;
  }
  webview_cglass_report();
  return 0;
}

/* "x,y,width,height,radius;..." - the radius may be left out. Panes that
   were there before and are not in the list are hidden, not destroyed, so
   a page that adds and removes panels does not churn visuals. */
WEBVIEW_API int webview_compositor_glass_rects(struct webview *w,
                                               const char *rects) {
  const char *cursor = rects;
  char *end;
  long n[5];
  long list[WEBVIEW_CGLASS_MAX][5];
  int fields;
  int count = 0;
  int i;

  if (!webview_cglass.on) {
    return -1;
  }
  /* new children (a <webview> tag) go on top; the glass stays under all */
  if ((w != NULL) && (webview_cglass.layer_window != NULL)) {
    SetWindowPos(webview_cglass.layer_window, HWND_BOTTOM, 0, 0, 0, 0,
                 SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE |
                     SWP_NOOWNERZORDER);
  }
  while ((cursor != NULL) && (*cursor != '\0') &&
         (count < WEBVIEW_CGLASS_MAX)) {
    n[4] = 0;
    for (fields = 0; fields < 5; fields++) {
      n[fields] = strtol(cursor, &end, 10);
      if (end == cursor) {
        break;
      }
      cursor = end;
      if (*cursor == ',') {
        cursor++;
      }
    }
    if ((fields >= 4) && (n[2] > 0) && (n[3] > 0)) {
      memcpy(list[count], n, sizeof(n));
      count++;
    }
    cursor = strchr(cursor, ';');
    if (cursor != NULL) {
      cursor++;
    }
  }
  if (webview_cglass_source == WEBVIEW_CGLASS_SHADER) {
    /* one sprite already covers the window; the shader draws the panes */
    webview_shader_glass_panes((const long(*)[5])list, count);
    webview_cglass.count = count;
    webview_cglass_report();
    return count;
  }
  for (i = 0; i < count; i++) {
    struct webview_cglass_pane *pane = &webview_cglass.panes[i];
    if ((pane->visual == NULL) && FAILED(webview_cglass_new_pane(pane))) {
      count = i;
      break;
    }
    webview_cglass_place(pane, list[i][0], list[i][1], list[i][2], list[i][3],
                         list[i][4]);
  }
  for (i = count; i < WEBVIEW_CGLASS_MAX; i++) {
    if (webview_cglass.panes[i].visual != NULL) {
      webview_cglass.panes[i].visual->v->SetIsVisible(
          webview_cglass.panes[i].visual, 0);
    }
  }
  webview_cglass.count = count;
  webview_cglass_report();
  return count;
}

WEBVIEW_API const char *webview_compositor_glass_status(void) {
  return webview_cglass_status;
}

WEBVIEW_API void webview_compositor_glass_layer(struct webview *w,
                                                int layer) {
  (void)w;
  webview_cglass_layer = ((layer == WEBVIEW_CGLASS_LAYER_CHILD) ||
                          (layer == WEBVIEW_CGLASS_LAYER_OVER))
                             ? layer
                             : WEBVIEW_CGLASS_LAYER_WINDOW;
}

/* internal: the window changed size (WM_SIZE) */
static void webview_compositor_glass_resized(struct webview *w) {
  if (webview_cglass.on && (webview_cglass.w == w) && (w != NULL)) {
    webview_cglass_layer_fit(w->priv.hwnd);
    if (webview_cglass_source == WEBVIEW_CGLASS_SHADER) {
      wvcg_unknown *brush = NULL;
      RECT client = {0, 0, 0, 0};
      GetClientRect(w->priv.hwnd, &client);
      /* the same brush back, its swapchain resized */
      if (SUCCEEDED(webview_shader_glass_brush(webview_cglass.compositor,
                                               w->priv.hwnd, client.right,
                                               client.bottom, &brush))) {
        WVCG_RELEASE(brush);
      }
      webview_cglass_shader_sprite();
    }
  }
}

/* internal: the window is about to move to window_x, window_y (its outer
   corner, WM_WINDOWPOSCHANGING). The shader draws for the client area's
   new corner before the move happens - see wv_shader_glass.inl. */
static void webview_compositor_glass_moving(struct webview *w, int window_x,
                                            int window_y) {
  RECT outer;
  POINT client = {0, 0};
  int x;
  int y;
  if (!webview_cglass.on || (webview_cglass.w != w) ||
      (webview_cglass_source != WEBVIEW_CGLASS_SHADER) ||
      !GetWindowRect(w->priv.hwnd, &outer) ||
      !ClientToScreen(w->priv.hwnd, &client)) {
    return;
  }
  /* the client area keeps its place inside the window during a move */
  x = window_x + (client.x - outer.left);
  y = window_y + (client.y - outer.top);
  if ((x != client.x) || (y != client.y)) {
    webview_shader_glass_moving(x, y);
  }
}

/* internal: the window moved (WM_MOVE). Only the shader cares: the
   compositor's own effects follow the window inside Windows. */
static void webview_compositor_glass_moved(struct webview *w) {
  if (webview_cglass.on && (webview_cglass.w == w) &&
      (webview_cglass_source == WEBVIEW_CGLASS_SHADER)) {
    webview_shader_glass_moved();
  }
}

/* internal: the window is going away (WM_DESTROY) */
static void webview_compositor_glass_destroyed(struct webview *w) {
  if (webview_cglass.on && (webview_cglass.w == w)) {
    webview_cglass_detach(0);
    snprintf(webview_cglass_status, sizeof(webview_cglass_status),
             "off: the window closed");
  }
}
