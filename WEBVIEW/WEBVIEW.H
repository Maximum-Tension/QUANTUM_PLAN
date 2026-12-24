/* ===========================================================================
 * webview.h - a window with a web page in it, for C.
 *
 * Windows   WebView2 (Chromium), or the Internet Explorer control where there
 *           is none, back to Windows 2000
 * Linux     WebKitGTK
 * macOS     WKWebView (WebKit), macOS 10.15 and newer
 *
 * HEADER ONLY. Include it once per program:
 *
 *     #include "webview/webview.h"
 *
 *     Windows   gcc main.c -Os -s -o app.exe -lole32 -lcomctl32 -loleaut32
 *                   -lgdi32 -lshell32
 *     Linux     gcc main.c -Os -s -o app     (glibc before 2.34: also -ldl
 *                                             and -lpthread)
 *     macOS     clang main.c -Os -o app
 *
 * The same program compiles on all three. Nothing to install to build it:
 * the browser is found and loaded when the program runs. -Os -s only make the
 * program small, 300 KB instead of 800; for a debugger take -g instead.
 *
 * Everything is `static`, so there is nothing to link and no .c file to add
 * to your build. Include it in exactly one translation unit - the library
 * keeps a little global state (which backend was chosen), and two copies of
 * that state in two object files would disagree with each other.
 *
 * The implementation is split into .inl files, included at the bottom in
 * dependency order. Read them in this order to follow the flow:
 *
 *   on every platform
 *     wv_unpack.inl     takes the scripts of webview/js/ out of their packing
 *     wv_bootstrap.inl  the JavaScript injected into every page
 *     wv_common.inl     JSON, bound functions, events to the page
 *     wv_guest_common.inl  the <webview> tag, the part without a browser
 *     wv_downlevel.inl  modern JavaScript to ES3 (used by the IE backend)
 *
 *   on Windows
 *     wv_util.inl       string, GUID and logging helpers
 *     wv_paths.inl      the one data folder (profiles)
 *     wv_mshtml.inl     the old Internet Explorer backend (Windows 7)
 *     wv_loader.inl     finding WebView2 and starting it, without a dll
 *     wv_edge.inl       the WebView2 backend
 *     wv_policy.inl     which of the two backends to use
 *     wv_window.inl     the native window, icon and message loop
 *     wv_api.inl        eval and dispatch
 *     wv_guest.inl      the <webview> tag: guest pages, content grabbing
 *     wv_dialog.inl     file and message dialogs
 *     wv_transparent.inl  transparent windows, one call
 *     wv_glass.inl      blurred "glass" windows (acrylic, Mica, blur)
 *     wv_options.inl    w.window.* switches and their setters
 *     wv_backdrop.inl   glass the page draws itself, from a screen copy
 *     wv_compositor.inl glass Windows' compositor draws, at your strength
 *     wv_shader_glass.inl ...or your HLSL shader, drawn in C, shown by it
 *     wv_serve.inl      a folder served at its own origin (root paths work)
 *
 *   on Linux and macOS: both browsers are WebKit, so they share webkit/
 *     webkit/wk_posix.inl   logging, crash notes, paths, the data folder
 *     webkit/wk_view.inl    one browser page: scripts, messages, loading
 *     webkit/wk_serve.inl   a folder served at its own origin
 *     webkit/wk_guest.inl   the <webview> tag
 *     webkit/wk_options.inl w.window and w.browser, transparency
 *     webkit/wk_panes.inl   glass behind parts of the page
 *     webkit/wk_api.inl     the calls of this file, on top of those
 *     linux/wl_*.inl        GTK 3 and WebKitGTK
 *     macos/wm_*.inl        AppKit and WKWebView, from plain C
 *
 * Optional, define before including:
 *     WEBVIEW_WIN32_ICON_RES  resource id of the window icon
 *     WEBVIEW_LEGACY_BELOW_MINOR  where "legacy Windows" starts (default 6.2)
 *     WEBVIEW_SERVE_HOST      the host name of a served folder (app.example)
 *     WEBVIEW_NO_GUEST_TAG    leave the <webview> tag out
 *
 * Based on webview by Serge Zaitsev (MIT), see LICENSE.
 * ===========================================================================
 */

#ifndef WEBVIEW_H
#define WEBVIEW_H

/* Which system this is for. One of the three is defined. */
#if defined(_WIN32)
#define WEBVIEW_WINAPI 1
#elif defined(__APPLE__)
#define WEBVIEW_COCOA 1
#else
#define WEBVIEW_GTK 1 /* Linux, and the BSDs with GTK */
#endif

/* gcc -std=c11 hides readlink() and friends without this. It only helps when
   webview.h is the first include; the default -std=gnu17 needs nothing. */
#if defined(WEBVIEW_GTK) && !defined(_GNU_SOURCE) && !defined(_DEFAULT_SOURCE)
#define _DEFAULT_SOURCE 1
#endif

/* Header only: every function has internal linkage. */
#define WEBVIEW_API static

#include <ctype.h>
#include <setjmp.h>
#include <stdarg.h>
#include <stddef.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#if !defined(WEBVIEW_WINAPI)
#include <pthread.h>
/* The name Windows programs size their path buffers with. New code can say
   WEBVIEW_URL_MAX, which is long enough for webview_local_url() anywhere. */
#ifndef MAX_PATH
#define MAX_PATH 4096
#endif
#endif
#define WEBVIEW_URL_MAX 4096

#ifdef __cplusplus
extern "C" {
#endif

#if defined(WEBVIEW_WINAPI)

#define CINTERFACE
#include <windows.h>

#include <commctrl.h>
#include <exdisp.h>
#include <mshtmhst.h>
#include <mshtml.h>
#include <shellapi.h>
#if defined(__has_include)
#if __has_include(<dwmapi.h>)
#include <dwmapi.h>
#endif
#else
#include <dwmapi.h>
#endif
#include <shobjidl.h>

#define WM_WEBVIEW_DISPATCH (WM_APP + 1)
#define WM_WEBVIEW_READY (WM_APP + 2)

/* ------------------------------------------------------------------------
 * Things older MinGW headers hide behind WINVER / _WIN32_WINNT.
 *
 * We only ever CALL these through GetProcAddress, so declaring them here
 * costs nothing at runtime and does not raise the Windows version your exe
 * needs - it just stops the build from failing on a toolchain whose headers
 * are set to an older target.
 * ------------------------------------------------------------------------ */
#ifndef WM_DPICHANGED
#define WM_DPICHANGED 0x02E0 /* Windows 8.1 */
#endif
#ifndef WS_EX_LAYERED
#define WS_EX_LAYERED 0x00080000
#endif
#ifndef LWA_COLORKEY
#define LWA_COLORKEY 0x00000001
#endif
#ifndef LWA_ALPHA
#define LWA_ALPHA 0x00000002
#endif
#ifndef DWM_BB_ENABLE
#define DWM_BB_ENABLE 0x00000001
#define DWM_BB_BLURREGION 0x00000002
#define DWM_BB_TRANSITIONONMAXIMIZED 0x00000004
typedef struct _DWM_BLURBEHIND {
  DWORD dwFlags;
  BOOL fEnable;
  HRGN hRgnBlur;
  BOOL fTransitionOnMaximized;
} DWM_BLURBEHIND;
#endif
/* Sent when DWM restarts or composition is toggled - everything we asked DWM
   for is gone at that point, including the window's alpha channel. It lives
   in dwmapi.h, which this library deliberately does not include (DWM is
   resolved at runtime instead), and some MinGW builds do not surface it
   through windows.h either. */
#ifndef WM_DWMCOMPOSITIONCHANGED
#define WM_DWMCOMPOSITIONCHANGED 0x031E
#endif

typedef struct webview2_struct webview2;

#endif /* WEBVIEW_WINAPI */

/* one C function exposed to the page, see webview_bind() below */
struct webview_binding;

/* one <webview> tag in the page, see wv_guest.inl */
struct webview_guest;

#if !defined(WEBVIEW_WINAPI)
/* The library's own state, on Linux and macOS (webkit/wk_view.inl). */
struct wk_view;
struct webview_priv {
  void *window;         /* GtkWindow *, NSWindow *: webview_window_handle() */
  struct wk_view *view; /* the main page */
  void *system;         /* the rest of it: struct wl_window, struct wm_window */
  pthread_t thread;     /* the one webview_init() ran on */
  int is_fullscreen;
  int page_fullscreen;    /* the main page has an element in fullscreen   */
  int fullscreen_by_page; /* ...and that is why the window is fullscreen  */
  int transparent;
  struct webview_binding *bindings;
  int binding_count;
  int binding_capacity;
  struct webview_guest *guests; /* live <webview> tags */
};
#else
struct webview_priv {
  HWND hwnd;
  IOleObject **browser;
  BOOL is_fullscreen;
  DWORD saved_style;
  DWORD saved_ex_style;
  RECT saved_rect;
  int saved_maximized;    /* was maximized before going fullscreen        */
  int page_fullscreen;    /* the main page has an element in fullscreen   */
  int fullscreen_by_page; /* ...and that is why the window is fullscreen  */
  webview2 *webview2;
  int transparent; /* swallow WM_ERASEBKGND while transparency is on */
  int hidden_frame; /* frameless glass: WS_CAPTION kept, WM_NCCALCSIZE hides
                       the frame - see wv_glass.inl */
  struct webview_binding *bindings;
  int binding_count;
  int binding_capacity;
  struct webview_guest *guests; /* live <webview> tags, see wv_guest.inl */
  /* webview_set_html() on the IE backend: the page waits here until the
     about:blank it is written into has finished loading (wv_mshtml.inl) */
  char *ie_html;
  DWORD ie_html_since; /* GetTickCount() when it started waiting */
  int ie_html_seen;    /* the about:blank load was seen happening */
  /* scripts given to webview_eval() while the page they are meant for is
     still on its way, oldest first (wv_api.inl) */
  struct webview_script *scripts;
};
#endif /* !WEBVIEW_WINAPI */

typedef struct webview webview;

typedef char *(*webview_external_invoke_cb_t)(struct webview *w,
                                             const char *arg);

/* ------------------------------------------------------------------------
 * Window settings - one independent toggle each, all defaulting to off.
 * Fill these in before webview_init() and it applies them for you; every
 * one also has a webview_window_set_* function you can call at any time.
 * See wv_options.inl.
 * ---------------------------------------------------------------------- */
/* Tri-state for w.browser.*: 0 leaves the browser's own default alone. */
#define WEBVIEW_DEFAULT 0
#define WEBVIEW_ON 1
#define WEBVIEW_OFF (-1)

/* ------------------------------------------------------------------------
 * Browser settings - the page-side half of the switches, same shape as
 * w.window but tri-state, so a memset means "the defaults". Those are
 * WebView2's on every platform: where WebKit does less by itself (no F5, no
 * ctrl+wheel zoom, no F12), the library adds it.
 * See wv_browser.inl.
 * ---------------------------------------------------------------------- */
struct webview_browser_options {
  int context_menu;      /* right-click menu, the one with Inspect on it */
  int devtools;          /* F12 and Inspect; follows w.debug by default  */
  int status_bar;        /* the URL popup in the bottom left corner      */
  int zoom_control;      /* ctrl+wheel and ctrl +/-                      */
  int accelerator_keys;  /* F5, ctrl+P, ctrl+R, ctrl+F, cmd on a Mac ... */
  int swipe_navigation;  /* touch swipe to go back and forward           */
  int script_dialogs;    /* alert(), confirm(), prompt()                 */
  int error_page;        /* Chromium's own navigation error page         */
  int script;            /* JavaScript itself                            */
  int html_fullscreen;   /* element.requestFullscreen() takes the whole
                            window fullscreen, like a browser does. On
                            unless set to WEBVIEW_OFF, which keeps the
                            element inside the window instead (on macOS
                            it does not go fullscreen at all then)     */
};

/* w.window.transparent. What each one is on Windows is in
   wv_transparent.inl and wv_glass.inl; on macOS GLASS, ACRYLIC, BLUR and
   the two MICAs are NSVisualEffectView materials, and on Linux they are the
   desktop's own blur where it has one (KDE Plasma), see
   webkit/wk_options.inl. */
enum webview_window_transparency {
  WEBVIEW_WINDOW_OPAQUE = 0,
  WEBVIEW_WINDOW_ALPHA = 1,       /* real per-pixel alpha                 */
  WEBVIEW_WINDOW_COLORKEY = 2,    /* one exact colour is cut out          */
  WEBVIEW_WINDOW_ACRYLIC = 3,     /* frosted glass, the old way           */
  WEBVIEW_WINDOW_ALPHA_PLAIN = 4, /* ALPHA without the layered step       */
  /* the desktop behind the window, blurred by the system */
  WEBVIEW_WINDOW_GLASS = 5,
  WEBVIEW_WINDOW_MICA = 6,
  WEBVIEW_WINDOW_MICA_ALT = 7,
  WEBVIEW_WINDOW_BLUR = 8
};

struct webview_window_options {
  int transparent;        /* 0 = off, or a WEBVIEW_WINDOW_* mode          */
  int frameless;          /* no title bar and no border                   */
  int always_on_top;      /* stays above other windows                    */
  int click_through;      /* mouse passes straight through to the desktop */
  int hide_from_taskbar;  /* no taskbar button, no alt-tab entry          */
  int center;             /* centre on the screen at startup              */
  int maximized;          /* start maximized                              */
  int fullscreen;         /* start fullscreen                             */
  int opacity;            /* 0-255 uniform opacity; 0 or 255 = opaque     */
  int corner_radius;      /* 0 = the system decides, -1 = square, or pixels
                             at 100% scaling - see wv_options.inl         */
  int webview_loaded;     /* set by the library when the page reports in;
                             read it, do not set it                        */
};

struct webview {
  const char *url;
  const char *title;
  int width;
  int height;
  int resizable;
  int debug;
  webview_external_invoke_cb_t external_invoke_cb;
  struct webview_window_options window;
  struct webview_browser_options browser;
  struct webview_priv priv;
  void *userdata;
};

enum webview_dialog_type {
  WEBVIEW_DIALOG_TYPE_OPEN = 0,
  WEBVIEW_DIALOG_TYPE_SAVE = 1,
  WEBVIEW_DIALOG_TYPE_ALERT = 2
};

enum webview_dialog_flag {
  WEBVIEW_DIALOG_FLAG_FILE = (0 << 0),
  WEBVIEW_DIALOG_FLAG_DIRECTORY = (1 << 0),

  WEBVIEW_DIALOG_FLAG_INFO = (1 << 1),
  WEBVIEW_DIALOG_FLAG_WARNING = (2 << 1),
  WEBVIEW_DIALOG_FLAG_ERROR = (3 << 1),
  WEBVIEW_DIALOG_FLAG_ALERT_MASK = (3 << 1),
};

typedef void (*webview_dispatch_fn)(struct webview *w, void *arg);

typedef struct webview_dispatch_arg webview_dispatch_arg;

struct webview_dispatch_arg {
  webview_dispatch_fn fn;
  struct webview *w;
  void *arg;
};

WEBVIEW_API int webview_run(const char *title, const char *url, int width,
                        int height, int resizable);

WEBVIEW_API int webview_init(struct webview *w);
WEBVIEW_API int webview_loop(struct webview *w, int blocking);
/* Run JavaScript in the page. Given after webview_init() or webview_set_html()
   it waits until that page has been read to its end, so what the page's scripts
   define is there. The same goes for events and webview_eval_result(). On the
   IE fallback only webview_set_html() is waited for. */
WEBVIEW_API int webview_eval(struct webview *w, const char *js);
WEBVIEW_API int webview_set_html(struct webview *w, const char *html);
WEBVIEW_API int webview_inject_css(struct webview *w, const char *css);
WEBVIEW_API void webview_set_title(struct webview *w, const char *title);
WEBVIEW_API void webview_set_fullscreen(struct webview *w, int fullscreen);
WEBVIEW_API void webview_set_color(struct webview *w, uint8_t r, uint8_t g,
                                   uint8_t b, uint8_t a);
WEBVIEW_API void webview_dialog(struct webview *w,
                                enum webview_dialog_type dlgtype, int flags,
                                const char *title, const char *arg,
                                char *result, size_t resultsz);
WEBVIEW_API void webview_dispatch(struct webview *w, webview_dispatch_fn fn,
                                  void *arg);
WEBVIEW_API void webview_terminate(struct webview *w);
WEBVIEW_API void webview_exit(struct webview *w);
WEBVIEW_API void webview_debug(const char *format, ...);
WEBVIEW_API void webview_print_log(const char *s);
/* Debugging aids, both off unless called. A name alone goes next to the
   exe. log_file: every log line, also in a file. crash_file: if the
   process dies of an unhandled exception, a note of what, where, the call
   stack and the library's last steps. "Where" is an offset in the exe:
   wv_util.inl and webkit/wk_posix.inl say how to get the line from it. */
WEBVIEW_API int webview_log_file(const char *name);
WEBVIEW_API int webview_crash_file(const char *name);

/* Extra command line switches for the browser process, e.g. "--disable-gpu".
   Must be called BEFORE webview_init(). WebKit has no command line: on macOS
   and Linux the library translates the few that have a twin there, and logs
   the others (LINUX-NOTES.md, MACOS-NOTES.md). */
WEBVIEW_API int webview_set_browser_arguments(const char *args);

/* Ask for a transparent background BEFORE the browser is created.
   Call this before webview_init().

   webview_set_transparent() can only run once the window exists, and that is
   already too late for the browser's FIRST painted frame: that frame uses the
   background colour decided when the WebView2 environment was created, and
   the default is opaque white. That is the "transparent for half a second,
   then white" flicker exactly.

   This sets WEBVIEW2_DEFAULT_BACKGROUND_COLOR, a documented WebView2
   environment variable (hex AARRGGBB), so the first frame is transparent too.
   You still want webview_set_transparent() after init, for the window side. */
WEBVIEW_API void webview_prefer_transparent(int transparent);

/* file:/// url for a file next to the exe, e.g. webview_local_url(buf, sizeof
   buf, "data/index.html"). */
WEBVIEW_API char *webview_local_url(char *buffer, size_t size,
                                    const char *relative);

/* Serve a folder of HTML, CSS and JS at a real origin, so "/css/x.css"
   (from the folder's root) and "css/x.css" (from the HTML file) both work as
   on a web server - under file:/// a root path means the drive. Call it
   before webview_init(), then use a root path as the address:

       webview_serve_folder("frontend");
       w.url = "/index.html";

   https://app.example/ on WebView2, http://app.example/ on IE,
   app://app.example/ on macOS and Linux. Returns -1 if the folder does not
   exist. See wv_serve.inl and webkit/wk_serve.inl. */
WEBVIEW_API int webview_serve_folder(const char *folder);
/* "https://app.example" (WebView2), "http://app.example" (IE) or
   "app://app.example" (WebKit); "" when no folder is served. */
WEBVIEW_API const char *webview_serve_origin(void);
/* "off", "serving at ...", or why it failed. */
WEBVIEW_API const char *webview_serve_info(void);

/* ------------------------------------------------------------------------
 * Binding C functions into the page
 *
 * Instead of one external_invoke_cb receiving every message as a string, you
 * can expose named functions that JavaScript calls directly:
 *
 *     webview_bind(&w, "app.readFile", &read_file, NULL);
 *
 *     const text = await app.readFile("notes.txt");
 *
 * Dotted names create the namespace for you. The JS side always gets a
 * Promise, because the answer has to travel back through the message loop -
 * so a binding can take as long as it likes without freezing the page.
 *
 * Your handler receives the arguments as a JSON array and must answer exactly
 * once with webview_return(), now or later:
 *
 *     static void read_file(struct webview *w, const char *seq,
 *                           const char *args, void *userdata) {
 *       webview_return(w, seq, 0, "\"file contents\"");   resolve
 *       webview_return(w, seq, 1, "\"no such file\"");    reject
 *     }
 *
 * The answer is JSON, so text goes in quotes - webview_json_escape() puts them
 * and escapes what has to be. The page gets exactly that value: "12" stays
 * text, [12] a list. NULL is null.
 *
 * Answering from another thread is fine: webview_return is safe to call
 * anywhere, it hops onto the UI thread itself.
 * ------------------------------------------------------------------------ */

/* status 0 resolves the promise, anything else rejects it. */
typedef void (*webview_bind_fn)(struct webview *w, const char *seq,
                                const char *args_json, void *userdata);

struct webview_binding {
  char *name;
  webview_bind_fn fn;
  void *userdata;
};

WEBVIEW_API int webview_bind(struct webview *w, const char *name,
                             webview_bind_fn fn, void *userdata);
WEBVIEW_API int webview_unbind(struct webview *w, const char *name);
WEBVIEW_API int webview_return(struct webview *w, const char *seq, int status,
                               const char *result_json);

/* internal: (re)install every binding's JS stub, handle an incoming call,
   and run a script on the UI thread */
WEBVIEW_API void webview_install_bindings(struct webview *w);
static int webview_dispatch_binding(struct webview *w, const char *message);
static void webview_eval_dispatched(struct webview *w, void *arg);
static char *webview_strdup(const char *s);
static void webview_apply_window_options(struct webview *w);
static void webview_apply_page_options(struct webview *w);
WEBVIEW_API int webview_apply_browser_options(struct webview *w);

/* internal: a page (the main one or a <webview> guest) entered or left
   HTML fullscreen - see wv_options.inl */
static void webview_html_fullscreen_changed(struct webview *w);
static int webview_html_fullscreen_allowed(struct webview *w);

/* internal: the <webview> tag (wv_guest.inl, webkit/wk_guest.inl) */
static int webview_guest_on_host_message(struct webview *w, const char *msg);
static void webview_guests_close_all(struct webview *w);
static void webview_guests_parent_resized(struct webview *w);
static int webview_guests_any_fullscreen(struct webview *w);
static void webview_guests_exit_fullscreen(struct webview *w);

/* internal: let the window live for a moment while something is waited for -
   one message, or a millisecond of sleep. 1 when the app was asked to quit
   (and the loop will still hear about it). */
static int webview_pump_once(struct webview *w);
/* internal: milliseconds since some moment */
static unsigned long webview_ticks(void);

#if defined(WEBVIEW_WINAPI)
static void webview_refresh_transparency(struct webview *w);
static int webview_erase_armed;
static void webview_erase_transparent(struct webview *w, HDC dc);
static int webview_retry_transparency(struct webview *w);
#define WEBVIEW_TRANSPARENCY_TIMER 0xB0B0
#define WEBVIEW_ERASE_TIMER 0xB0B2

/* internal: webview_set_html() on the IE backend (wv_mshtml.inl) */
#define WEBVIEW_IE_WRITE_TIMER 0xB0BA

/* internal: scripts wait for the page they are for (wv_api.inl), though not
   for ever (the timer, wv_edge.inl) */
#define WEBVIEW_PAGE_TIMER 0xB0BC
static int webview_page_is_coming(struct webview *w);
static void webview_page_is_there(struct webview *w);
static void webview_let_scripts_go(struct webview *w, int run);

/* internal: corner radius (wv_options.inl) */
static void webview_apply_corners(struct webview *w);

/* internal: the self-drawn glass backdrop (wv_backdrop.inl) */
#define WEBVIEW_BACKDROP_TIMER 0xB0B6
#define WEBVIEW_BACKDROP_REVEAL_TIMER 0xB0B8
#define WEBVIEW_BACKDROP_FRAME (WM_APP + 0x0B0B) /* a display refresh */
static void webview_backdrop_rehide(struct webview *w);
static void webview_backdrop_sizemove(struct webview *w, int entering);
static void webview_backdrop_tick(struct webview *w);
static void webview_backdrop_moved(struct webview *w);
static void webview_backdrop_destroyed(struct webview *w);

/* internal: compositor glass (wv_compositor.inl) */
static void webview_compositor_glass_destroyed(struct webview *w);
static void webview_compositor_glass_resized(struct webview *w);
static void webview_compositor_glass_moved(struct webview *w);
static void webview_compositor_glass_moving(struct webview *w, int window_x,
                                            int window_y);
/* internal: the shader's glass (wv_shader_glass.inl) takes the backdrop's
   frames, and draws on its ticks */
static int webview_shader_glass_frame(const unsigned char *rgb, int width,
                                      int height, int scale, int margin,
                                      int shot_x, int shot_y);
static void webview_shader_glass_tick(void);
static void webview_backdrop_activated(struct webview *w, int active);
static void webview_backdrop_retime(struct webview *w, int active);
static void webview_backdrop_frame(struct webview *w);
static void webview_backdrop_page_takes_shared(void);

/* internal: blurred backdrops (wv_glass.inl) */
static int webview_mode_is_glass(int mode);
static int webview_glass_apply(struct webview *w, int mode);
static void webview_glass_clear(struct webview *w, int mode);
static int webview_glass_keep_active_now(struct webview *w);
static void webview_glass_settings_changed(struct webview *w, UINT msg,
                                           LPARAM lParam);
static int webview_glass_nccalcsize(struct webview *w, HWND hwnd,
                                    WPARAM wParam, LPARAM lParam,
                                    LRESULT *result);

/* internal: the <webview> tag on Windows (wv_guest.inl) */
#define WEBVIEW_GUEST_DRAG_TIMER 0xB0B4
static void webview_guests_parent_moved(struct webview *w);
static void webview_guest_drag_tick(struct webview *w);
static void webview_guest_install_host_script(webview2 *pwv2);
#endif /* WEBVIEW_WINAPI */

/* ------------------------------------------------------------------------
 * C -> JavaScript messaging (added)
 * ------------------------------------------------------------------------ */

/* Quote and escape a UTF-8 string as a JSON string literal.
   Returns a malloc'ed buffer (including the surrounding double quotes)
   that the caller must free(), or NULL on allocation failure. */
WEBVIEW_API char *webview_json_escape(const char *s);

/* Deliver an event to the page. `json` must be a valid JSON value
   (object, array, string, number, true/false/null) or NULL for null.
   On the page: window.webview.on("name", function (data) { ... })
   It waits for the page like webview_eval(), so a listener that the page's own
   script adds while the page is read is there in time. */
WEBVIEW_API int webview_emit(struct webview *w, const char *name,
                             const char *json);

/* Same, but `value` is a plain string that is escaped for you. */
WEBVIEW_API int webview_emit_str(struct webview *w, const char *name,
                                 const char *value);

/* Thread-safe version of webview_emit: may be called from any thread,
   the event is delivered on the UI thread. */
WEBVIEW_API int webview_emit_async(struct webview *w, const char *name,
                                   const char *json);

/* Callback receiving the result of an evaluated script, as JSON.
   `json` is "null" when the script failed or returned nothing. */
typedef void (*webview_eval_cb_t)(struct webview *w, const char *json,
                                  void *userdata);

/* Evaluate JavaScript and get the result back in C, as JSON. Returns -1 on
   the IE fallback. The callback runs on the UI thread. One that still waits for
   its page when the window closes gets "null". WebView2 sorts an object's keys
   by name, WebKit leaves them as they are. */
WEBVIEW_API int webview_eval_result(struct webview *w, const char *js,
                                    webview_eval_cb_t cb, void *userdata);

/* ------------------------------------------------------------------------
 * Data folder (wv_paths.inl, webkit/wk_posix.inl)
 *
 * Everything lives in one folder,
 *   Windows  %LOCALAPPDATA%\webview-c\
 *   macOS    ~/Library/Application Support/webview-c/
 *   Linux    ~/.local/share/webview-c/  (or in $XDG_DATA_HOME)
 * and in it projects/<project>/: cookies, storage and cache, one folder per
 * project. On macOS WebKit keeps those itself, in ~/Library/WebKit/.
 * ---------------------------------------------------------------------- */

/* The project name. Every program using the same name shares one profile.
   NULL = the program's name, without ".exe". Before webview_init(). */
WEBVIEW_API void webview_set_app_name(const char *name);

/* Move the whole root (UTF-8). NULL = the folder above. Before
   webview_init(). The WEBVIEW_DATA_ROOT environment variable does the same. */
WEBVIEW_API void webview_set_data_root(const char *path);

/* <root>/projects/<project>/<sub>, created. For your own files. */
WEBVIEW_API char *webview_data_dir(char *buffer, size_t size, const char *sub);

/* Delete a project's data (NULL = this one). Only while no browser uses it. */
WEBVIEW_API int webview_data_clear(const char *project);

/* ------------------------------------------------------------------------
 * The <webview> tag (wv_guest.inl, webkit/wk_guest.inl) - mostly driven from
 * the page:
 *
 *     <webview src="https://example.com"><p>fallback</p></webview>
 *
 * Every tag gets a numeric id, readable as el.guestId, which these take.
 * ---------------------------------------------------------------------- */

/* Run a script in a guest page and get its result as JSON. */
WEBVIEW_API int webview_guest_eval(struct webview *w, int guest_id,
                                   const char *js, webview_eval_cb_t cb,
                                   void *userdata);

/* Point a guest somewhere else. */
WEBVIEW_API int webview_guest_navigate(struct webview *w, int guest_id,
                                       const char *url);

/* Let pages from this origin use the <webview> tag, e.g.
   "https://app.example.com". Local pages (file://, about:, data:, localhost)
   always may; any other page - say a remote site shown in the main window -
   may not, because a guest can open any site and read it back. "*" allows
   every origin. */
WEBVIEW_API int webview_guest_allow_origin(const char *origin);

/* ------------------------------------------------------------------------
 * Which browser it is
 * ---------------------------------------------------------------------- */

/* What webview_backend() returns, after webview_init(). 0 is the only one a
   page has to be careful with; the others are modern browsers. */
enum webview_engine {
  WEBVIEW_ENGINE_IE = 0,       /* Windows: fell back to MSHTML/IE */
  WEBVIEW_ENGINE_WEBVIEW2 = 1, /* Windows: Chromium               */
  WEBVIEW_ENGINE_WEBKIT = 2    /* Linux: WebKitGTK, macOS: WKWebView */
};
WEBVIEW_API int webview_backend(struct webview *w);

/* Human readable explanation of the backend choice - useful to find out
   why WebView2 was not picked on a user's machine, or which WebKit it is. */
WEBVIEW_API const char *webview_backend_info(void);

/* Which backend webview_init() should pick. Set BEFORE webview_init().
   Windows only: Linux and macOS have one, and ignore this. */
enum webview_backend_policy {
  /* WebView2 when a runtime is there, otherwise MSHTML/IE, on any Windows
     version, with no message box (the same as ALLOW_IE). Below Windows 7
     WebView2 is not even looked for. This is the default. */
  WEBVIEW_BACKEND_AUTO = 0,
  /* WebView2 or nothing: message box + webview_init() returns -2. */
  WEBVIEW_BACKEND_WEBVIEW2 = 1,
  /* WebView2 first, silent MSHTML/IE fallback on any Windows version. */
  WEBVIEW_BACKEND_ALLOW_IE = 2,
  /* Never touch WebView2, go straight to MSHTML/IE. */
  WEBVIEW_BACKEND_IE = 3
};

WEBVIEW_API void webview_set_backend_policy(int policy);

/* Shorthand for WEBVIEW_BACKEND_ALLOW_IE / WEBVIEW_BACKEND_WEBVIEW2. */
WEBVIEW_API void webview_set_ie_fallback(int allow);

/* 1 on Windows 7 or older (see WEBVIEW_LEGACY_BELOW_* to move the line). */
WEBVIEW_API int webview_is_legacy_windows(void);

/* Modern JavaScript on the IE fallback (wv_legacy.inl): pages, .js files,
   webview_set_html() and webview_eval() are translated to ES3 and get the
   runtime they need. On by default; 0 turns it off. */
WEBVIEW_API void webview_set_legacy_js(int enabled);

/* Opens the devtools now: WebView2's own window, or on the IE backend a
   console and element inspector drawn into the page (F12 opens it there
   too, when w.browser.devtools or w.debug is on). */
WEBVIEW_API void webview_open_devtools(struct webview *w);

/* The translator itself: modern JavaScript in, ES3 out (malloc'd, free it).
   A script with nothing newer than ES3 comes back unchanged. NULL on a
   syntax error or a feature it cannot translate, with the reason in err.
   The output calls helpers from webview/js/legacy_runtime.js. */
WEBVIEW_API char *webview_downlevel(const char *src, size_t len, char *err,
                                    size_t errlen);

/* WEBVIEW_DOWNLEVEL_OLD_IE: translate for IE8 and older, which have no
   getters or setters on plain objects (and IE6/7 no Element.prototype):
   o.name goes through __wv.g / __wv.s / __wv.d when name is a getter or
   setter some script declared, or an element property or method IE6/7
   lack. The IE backend turns it on by itself when it finds IE8 or older. */
#define WEBVIEW_DOWNLEVEL_OLD_IE 1
WEBVIEW_API void webview_downlevel_mode(int flags);

/* Real OS version, read through RtlGetVersion so the manifest cannot lie
   about it (GetVersionEx where ntdll has no RtlGetVersion). Any pointer may
   be NULL. All zeros when it is not Windows. */
WEBVIEW_API void webview_windows_version(int *major, int *minor, int *build);

/* Drop the title bar and border. You lose dragging, resizing and snap with
   it - handle WM_NCHITTEST yourself if you want them back. */
WEBVIEW_API void webview_set_frameless(struct webview *w, int frameless);

/* Give the window a real alpha channel and make WebView2 paint with a
   transparent background, so the page composites onto whatever is behind it.
   Your CSS has to cooperate:  html, body { background: transparent; }
   Returns 0 on success, -1 if the runtime is too old (needs 1.0.774.44) or
   the MSHTML fallback is in use. */
WEBVIEW_API int webview_set_transparent(struct webview *w, int transparent);

/* Frosted glass behind the page (Windows 10/11 acrylic) instead of the bare
   desktop. Same requirements as webview_set_transparent. */
WEBVIEW_API int webview_set_acrylic(struct webview *w, int enabled);

/* Glass - the desktop behind the window, blurred by Windows. Pick it with
   w.window.transparent = WEBVIEW_WINDOW_GLASS (or _MICA, _MICA_ALT, _BLUR);
   these tune it. See wv_glass.inl and examples/10_glass.
     webview_glass_tuning   -1 leaves a switch alone: layered prime,
                            blur-behind alpha, extend the frame over the
                            client area, keep the material while inactive
     webview_set_glass_dark dark or light variant of the material
     webview_glass_info     which API drew it, and what it returned */
WEBVIEW_API void webview_glass_tuning(int layered, int blur_behind,
                                      int extend_frame, int keep_active);
WEBVIEW_API void webview_set_glass_dark(int dark);
WEBVIEW_API const char *webview_glass_info(void);
/* Why Windows will not draw any material right now - transparency effects
   off, energy saver, Remote Desktop - or NULL if it will. The page also gets
   window.webview.on("glass", e => e.blocked) when that changes. */
WEBVIEW_API const char *webview_glass_blocked(void);

/* Glass the page draws itself: a live picture of the desktop behind the
   window, posted to the page, so it can blur at any strength and bend it
   with SVG filters. Taken with the Magnification API, which leaves the
   window out of that picture only - it stays in screenshots, recordings and
   screen sharing. Where that is not available, the window is excluded from
   all capture instead (Windows 10 2004+). See wv_backdrop.inl and the
   page-drawn glass in examples/10_glass. */
WEBVIEW_API int webview_backdrop_start(struct webview *w, int fps, int scale,
                                       int margin);
WEBVIEW_API void webview_backdrop_stop(struct webview *w);
/* Where the picture comes from. AUTO, the default, is the magnifier and
   exclusion only if the magnifier cannot. webview_backdrop_source() says
   which one is running (0 when off). */
#define WEBVIEW_BACKDROP_SOURCE_AUTO 0
#define WEBVIEW_BACKDROP_SOURCE_MAGNIFIER 1 /* in every capture, live     */
#define WEBVIEW_BACKDROP_SOURCE_EXCLUSION 2 /* out of capture, see below  */
WEBVIEW_API void webview_backdrop_set_source(struct webview *w, int source);
WEBVIEW_API int webview_backdrop_source(void);
/* Who can see the window in screenshots and screen sharing while the
   backdrop runs - see "who can see it" in wv_backdrop.inl. With the
   magnifier, only HIDDEN changes anything. */
#define WEBVIEW_BACKDROP_SCREENSHOTS 0 /* exclusion: screenshot keys bring
                                          it back                         */
#define WEBVIEW_BACKDROP_HIDDEN 1      /* never in any capture            */
#define WEBVIEW_BACKDROP_VISIBLE 2     /* exclusion: always in capture;
                                          picture refreshed every 2 s     */
WEBVIEW_API void webview_backdrop_set_capture(struct webview *w, int policy);
/* e.g. 60 while focused, 30 behind other windows; 0 = the start() fps */
WEBVIEW_API void webview_backdrop_set_fps(struct webview *w, int focused,
                                          int background);
WEBVIEW_API const char *webview_backdrop_status(void);

/* Glass drawn by Windows' compositor (DWM) in the same pass as the window,
   so it never trails a moving window - and the blur strength, saturation
   and brightness are yours. Needs Windows 10 1809+, WEBVIEW_WINDOW_ALPHA
   and a transparent page. The page says where the panes are:
   "x,y,width,height,radius;..." in window pixels. See wv_compositor.inl
   and examples/12_compositor_glass.
   macOS, and Linux with KDE Plasma on X11, put the system's own blur behind
   the panes: same calls, but the strength is the system's, and there are no
   shaders (webkit/wk_panes.inl). start() returns -1 on other desktops. */
#define WEBVIEW_CGLASS_BACKDROP 0 /* what is behind the pane, sharp       */
#define WEBVIEW_CGLASS_HOST 1     /* Windows' copy, blurred by Windows    */
#define WEBVIEW_CGLASS_TEST 2     /* see-through red: are the panes there */
#define WEBVIEW_CGLASS_SHADER 3   /* your HLSL over the backdrop's picture */
#define WEBVIEW_CGLASS_MAX 32     /* panes at once                        */
WEBVIEW_API int webview_compositor_glass_start(struct webview *w,
                                               int source);
/* Where the glass's visuals live. The default is the one to use; the others
   are there to find out what a Windows build does. Takes effect at the next
   start(). */
#define WEBVIEW_CGLASS_LAYER_CHILD 0  /* a child window under the browser:
                                         does not show on Windows 11      */
#define WEBVIEW_CGLASS_LAYER_WINDOW 1 /* the window itself, under children:
                                         the default                      */
#define WEBVIEW_CGLASS_LAYER_OVER 2   /* the window, OVER the page: a test  */
WEBVIEW_API void webview_compositor_glass_layer(struct webview *w, int layer);
/* WEBVIEW_CGLASS_SHADER: the page's HLSL draws the glass, in C, from the
   picture webview_backdrop_start() takes - no trailing behind a moving
   window, and any shader. The shader defines
       float3 glass(float2 p, float2 size, float2 pixel)
   with sharp_at(p), soft_at(p), mask_at(uv), g_time, g_radius, params[].
   See wv_shader_glass.inl. -1 and the error in the status if it does not
   compile; the last good shader stays. */
WEBVIEW_API int webview_compositor_glass_shader(struct webview *w,
                                                const char *hlsl);
/* params[index] in the shader, index 0..15 */
WEBVIEW_API void webview_compositor_glass_param(struct webview *w, int index,
                                                float a, float b, float c,
                                                float d);
/* draw on every display refresh, for shaders that move by themselves */
WEBVIEW_API void webview_compositor_glass_animate(struct webview *w,
                                                  int animate);
/* g_time in the shader right now, seconds - to stamp events like a click */
WEBVIEW_API float webview_compositor_glass_time(void);
/* mask_at(uv) in the shader: a grey picture over the pane, one byte a pixel */
WEBVIEW_API void webview_compositor_glass_mask(struct webview *w,
                                               const unsigned char *gray,
                                               int width, int height);
WEBVIEW_API void webview_compositor_glass_stop(struct webview *w);
/* blur 0-100 (0 = clear), saturation 0-3 (1 = as it is), brightness
   0.25-4 (1 = as it is) */
WEBVIEW_API int webview_compositor_glass_set(struct webview *w, float blur,
                                             float saturation,
                                             float brightness);
WEBVIEW_API int webview_compositor_glass_rects(struct webview *w,
                                               const char *rects);
WEBVIEW_API const char *webview_compositor_glass_status(void);

/* Transparency without needing a window alpha channel: a layered window
   punches out every pixel of exactly this colour, and WebView2 is told to
   paint it wherever the page paints nothing. Works where the alpha routes
   do not, at the cost of hard edges. Pick a colour you never draw. */
WEBVIEW_API int webview_set_transparent_colorkey(struct webview *w, uint8_t r,
                                                 uint8_t g, uint8_t b);

/* Colour WebView2 paints where the page paints nothing. Alpha 0 goes with
   webview_set_transparent(); a solid colour is the quickest way to prove the
   call is reaching the runtime. Needs runtime 1.0.774.44 or newer. */
WEBVIEW_API int webview_set_background(struct webview *w, uint8_t r, uint8_t g,
                                       uint8_t b, uint8_t a);

/* Replace the window icon at runtime with an .ico file. */
WEBVIEW_API int webview_set_icon(struct webview *w, const char *icoPath);

/* Take the icon out of an .exe or .dll file instead. Pass NULL for this
   application's own exe, and `index` 0 for its first icon group.
   Windows only, -1 elsewhere. */
WEBVIEW_API int webview_set_icon_from_module(struct webview *w,
                                             const char *modulePath,
                                             int index);

/* ------------------------------------------------------------------------
 * The window and browser switches, while it runs (wv_options.inl)
 *
 * w.window.* and w.browser.* once more, one call each. They keep the struct
 * up to date, so reading w.window.always_on_top always tells the truth.
 * ---------------------------------------------------------------------- */
WEBVIEW_API void webview_window_set_frameless(struct webview *w, int on);
WEBVIEW_API void webview_window_set_fullscreen(struct webview *w, int on);
WEBVIEW_API void webview_window_set_always_on_top(struct webview *w, int on);
WEBVIEW_API void webview_window_set_click_through(struct webview *w, int on);
WEBVIEW_API void webview_window_set_taskbar(struct webview *w, int shown);
WEBVIEW_API void webview_window_set_opacity(struct webview *w, int opacity);
WEBVIEW_API void webview_window_set_transparent(struct webview *w, int mode);
WEBVIEW_API void webview_window_set_corner_radius(struct webview *w,
                                                  int radius);
WEBVIEW_API void webview_window_center(struct webview *w);
WEBVIEW_API void webview_window_refresh_transparency(struct webview *w);

WEBVIEW_API void webview_browser_set_context_menu(struct webview *w, int on);
WEBVIEW_API void webview_browser_set_devtools(struct webview *w, int on);
WEBVIEW_API void webview_browser_set_zoom_control(struct webview *w, int on);
WEBVIEW_API void webview_browser_set_status_bar(struct webview *w, int on);
WEBVIEW_API void webview_browser_set_accelerator_keys(struct webview *w,
                                                      int on);

/* What a title bar does, for a window without one. Call the first two from
   a mousedown in the page, while the button is still down: the system takes
   the mouse from there, snapping to the screen's edges included. */
#define WEBVIEW_EDGE_LEFT 1
#define WEBVIEW_EDGE_RIGHT 2
#define WEBVIEW_EDGE_TOP 4
#define WEBVIEW_EDGE_BOTTOM 8 /* corners: WEBVIEW_EDGE_TOP | WEBVIEW_EDGE_LEFT */
WEBVIEW_API void webview_window_begin_move(struct webview *w);
WEBVIEW_API void webview_window_begin_resize(struct webview *w, int edges);
WEBVIEW_API void webview_window_minimize(struct webview *w);
WEBVIEW_API void webview_window_maximize(struct webview *w, int on);
WEBVIEW_API int webview_window_is_maximized(struct webview *w);

/* The window itself: an HWND, a GtkWindow * or an NSWindow *. For what the
   library has no call for. */
WEBVIEW_API void *webview_window_handle(struct webview *w);

/* Open an address the way a click in the desktop would: a web address in the
   user's browser, a file in its program. 0, or -1 if nothing would take it. */
WEBVIEW_API int webview_open_external(const char *url);
/* 1 when the system is set to dark for apps, to start in the same theme. */
WEBVIEW_API int webview_system_dark(void);

/* The transparency calls behind w.window.transparent (wv_transparent.inl) */
WEBVIEW_API int webview_window_transparency(struct webview *w, int mode);
WEBVIEW_API const char *webview_transparency_report(struct webview *w,
                                                    char *buffer, size_t size);
/* The colour WEBVIEW_WINDOW_COLORKEY cuts out, magenta unless set. */
WEBVIEW_API void webview_set_colorkey(uint8_t r, uint8_t g, uint8_t b);
/* What webview_set_background() was told, read back from the browser. */
WEBVIEW_API int webview_get_background(struct webview *w, uint8_t *r,
                                       uint8_t *g, uint8_t *b, uint8_t *a);
/* Major version of the browser; 1 when it is a WebView2 that lost
   transparency (144 and 145). */
WEBVIEW_API int webview_runtime_major(void);
WEBVIEW_API int webview_runtime_transparency_broken(void);

/* --------------------------------------------------------------------------
 * Implementation
 * ------------------------------------------------------------------------*/

#if defined(WEBVIEW_WINAPI)

/* Set by webview_init(): 1 = WebView2, 0 = the MSHTML/IE fallback. */
static int webview_webview2_enabled = 0;

#include "WV_UTIL.INL"
#include "WV_UNPACK.INL"
#include "WV_BOOTSTRAP.INL"
#include "WV_COMMON.INL"
#include "WV_PATHS.INL"
#include "WV_DOWNLEVEL.INL"
#include "WV_LEGACY.INL"
#include "WV_MSHTML.INL"

#include "ms.webview2/include/WebView2.h"
#if !defined(__WebView2_LIBRARY_DEFINED__)
#error "WebView2.h was not usable - check the include path"
#endif

#include "WV_SERVE.INL"

#include "WV_LOADER.INL"
#include "WV_EDGE.INL"
#include "WV_POLICY.INL"
#include "WV_WINDOW.INL"
#include "WV_API.INL"
#include "WV_GUEST_COMMON.INL"
#include "WV_GUEST.INL"
#include "WV_DIALOG.INL"
#include "WV_TRANSPARENT.INL"
#include "WV_GLASS.INL"
#include "WV_OPTIONS.INL"
#include "WV_BACKDROP.INL"
#include "WV_COMPOSITOR.INL"
#include "WV_SHADER_GLASS.INL"
#include "WV_BROWSER.INL"

#else /* Linux and macOS: WebKit */

#include "webkit/wk_posix.inl"
#include "WV_UNPACK.INL"
#include "WV_BOOTSTRAP.INL"
#include "WV_COMMON.INL"
#include "WV_DOWNLEVEL.INL"
#include "WV_GUEST_COMMON.INL"
#include "webkit/wk_view.inl"
#include "webkit/wk_serve.inl"
#include "webkit/wk_guest.inl"
#include "webkit/wk_options.inl"
#include "webkit/wk_panes.inl"
#if defined(WEBVIEW_COCOA)
#include "macos/wm_objc.inl"
#include "macos/wm_view.inl"
#include "macos/wm_window.inl"
#include "macos/wm_guest.inl"
#else
#include "linux/wl_load.inl"
#include "linux/wl_view.inl"
#include "linux/wl_window.inl"
#include "linux/wl_guest.inl"
#endif
#include "webkit/wk_api.inl"

#endif /* !WEBVIEW_WINAPI */

#ifdef __cplusplus
}
#endif

#endif /* WEBVIEW_H */
