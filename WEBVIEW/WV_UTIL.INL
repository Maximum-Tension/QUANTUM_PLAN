/* ---------------------------------------------------------------------------
 * wv_util.inl - small helpers for Windows
 *
 * UTF-8 <-> UTF-16, GUID compare, the registry, logging, crash notes.
 *
 * Included by webview.h. Not meant to be compiled on its own.
 * -------------------------------------------------------------------------*/

#ifdef __cplusplus
#define iid_ref(x) &(x)
#define iid_unref(x) *(x)
#else
#define iid_ref(x) (x)
#define iid_unref(x) (x)
#endif

static inline WCHAR *webview_to_utf16(const char *s) {
  DWORD size = MultiByteToWideChar(CP_UTF8, 0, s, -1, 0, 0);
  WCHAR *ws = (WCHAR *)GlobalAlloc(GMEM_FIXED, sizeof(WCHAR) * size);
  if (ws == NULL) {
    return NULL;
  }
  MultiByteToWideChar(CP_UTF8, 0, s, -1, ws, size);
  return ws;
}

static inline char *webview_from_utf16(WCHAR *ws) {
  int n = WideCharToMultiByte(CP_UTF8, 0, ws, -1, NULL, 0, NULL, NULL);
  char *s = (char *)GlobalAlloc(GMEM_FIXED, n);
  if (s == NULL) {
    return NULL;
  }
  WideCharToMultiByte(CP_UTF8, 0, ws, -1, s, n, NULL, NULL);
  return s;
}

/* The names of the Windows interfaces that the library asks for or offers.
   libuuid has them too, but gcc's comes in one lump: 1500 of them, 25 KB, for
   these few. */
static const IID webview_IID_NULL = {
    0x00000000, 0x0000, 0x0000, {0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00}};
static const IID webview_IID_IUnknown = {
    0x00000000, 0x0000, 0x0000, {0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46}};
static const IID webview_IID_IClassFactory = {
    0x00000001, 0x0000, 0x0000, {0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46}};
static const IID webview_IID_IDispatch = {
    0x00020400, 0x0000, 0x0000, {0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46}};
static const IID webview_IID_IOleObject = {
    0x00000112, 0x0000, 0x0000, {0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46}};
static const IID webview_IID_IOleInPlaceObject = {
    0x00000113, 0x0000, 0x0000, {0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46}};
static const IID webview_IID_IOleInPlaceActiveObject = {
    0x00000117, 0x0000, 0x0000, {0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46}};
static const IID webview_IID_IOleClientSite = {
    0x00000118, 0x0000, 0x0000, {0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46}};
static const IID webview_IID_IOleInPlaceSite = {
    0x00000119, 0x0000, 0x0000, {0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46}};
static const IID webview_IID_IServiceProvider = {
    0x6D5140C1, 0x7436, 0x11CE, {0x80, 0x34, 0x00, 0xAA, 0x00, 0x60, 0x09, 0xFA}};
static const IID webview_IID_IInternetSecurityManager = {
    0x79EAC9EE, 0xBAF9, 0x11CE, {0x8C, 0x82, 0x00, 0xAA, 0x00, 0x4B, 0xA9, 0x0B}};
static const IID webview_IID_IDocHostUIHandler = {
    0xBD3F23C0, 0xD43E, 0x11CF, {0x89, 0x3B, 0x00, 0xAA, 0x00, 0xBD, 0xCE, 0x1A}};
static const IID webview_IID_IHTMLDocument2 = {
    0x332C4425, 0x26CB, 0x11D0, {0xB4, 0x83, 0x00, 0xC0, 0x4F, 0xD9, 0x01, 0x19}};
static const IID webview_IID_IWebBrowser2 = {
    0xD30C1661, 0xCDAF, 0x11D0, {0x8A, 0x3E, 0x00, 0xC0, 0x4F, 0xC9, 0xE2, 0x6E}};
static const CLSID webview_CLSID_WebBrowser = {
    0x8856F961, 0x340A, 0x11D0, {0xA9, 0x6B, 0x00, 0xC0, 0x4F, 0xD7, 0x05, 0xA2}};

static int iid_eq(REFIID a, const IID *b) {
  return memcmp((const void *)iid_ref(a), (const void *)b, sizeof(GUID)) == 0;
}

/* RegGetValueA, by hand: that one is Vista and newer, and an exe importing
   it does not even start on XP. `type` is REG_SZ (the string comes back
   terminated) or REG_DWORD; *size is the room in data, then what was read. */
static LONG webview_reg_read(HKEY root, const char *subkey, const char *name,
                             DWORD type, void *data, DWORD *size) {
  HKEY key;
  DWORD got = 0, room = *size;
  LONG r = RegOpenKeyExA(root, subkey, 0, KEY_READ, &key);
  if (r != ERROR_SUCCESS) {
    return r;
  }
  if ((type == REG_SZ) && (room > 0)) {
    room--; /* keep a byte for the terminator */
  }
  *size = room;
  r = RegQueryValueExA(key, name, NULL, &got, (BYTE *)data, size);
  RegCloseKey(key);
  if (r != ERROR_SUCCESS) {
    return r;
  }
  if (type == REG_SZ) {
    if ((got != REG_SZ) && (got != REG_EXPAND_SZ)) {
      return ERROR_UNSUPPORTED_TYPE;
    }
    ((char *)data)[*size] = 0;
  } else if (got != type) {
    return ERROR_UNSUPPORTED_TYPE;
  }
  return ERROR_SUCCESS;
}

/* A file next to the exe, for webview_log_file() and webview_crash_file():
   `name` alone is put beside the executable, a full path is used as is. */
static int webview_beside_exe(char *out, size_t size, const char *name) {
  DWORD len;
  char *slash;
  if ((name == NULL) || (size < MAX_PATH)) {
    return -1;
  }
  if ((strchr(name, '\\') != NULL) || (strchr(name, '/') != NULL) ||
      (strchr(name, ':') != NULL)) {
    snprintf(out, size, "%s", name);
    return 0;
  }
  len = GetModuleFileNameA(NULL, out, (DWORD)size);
  if ((len == 0) || (len >= size)) {
    return -1;
  }
  slash = strrchr(out, '\\');
  if (slash == NULL) {
    return -1;
  }
  snprintf(slash + 1, size - (size_t)(slash + 1 - out), "%s", name);
  return 0;
}

static FILE *webview_log_out = NULL;

/* Also write every log line to a file - started empty. For a -mwindows
   build, which has no console to read them in. */
WEBVIEW_API int webview_log_file(const char *name) {
  char path[MAX_PATH];
  if (webview_beside_exe(path, sizeof(path), name) != 0) {
    return -1;
  }
  if (webview_log_out != NULL) {
    fclose(webview_log_out);
  }
  webview_log_out = fopen(path, "w");
  return (webview_log_out != NULL) ? 0 : -1;
}

/* Goes to the debugger (DebugView, Visual Studio) AND to stderr, so a
   console build shows everything without any extra tooling. A -mwindows
   build has no console, and then the stderr half simply goes nowhere -
   webview_log_file() catches it. */
WEBVIEW_API void webview_print_log(const char *s) {
  OutputDebugStringA(s);
  OutputDebugStringA("\n");
  if (stderr != NULL) {
    fputs(s, stderr);
    fputc('\n', stderr);
    fflush(stderr);
  }
  if (webview_log_out != NULL) {
    fputs(s, webview_log_out);
    fputc('\n', webview_log_out);
    fflush(webview_log_out);
  }
}

/* ------------------------------------------------------------ crash notes
 *
 * For "it just closes": webview_crash_file("crash.txt") makes a crash -
 * an unhandled exception anywhere in the process - leave a note saying
 * what happened, where (module + offset, and the call stack the same way),
 * and the library's last few steps (webview_step) before it. Nothing is
 * written unless the process crashes.
 *
 * Built once more with -g instead of -s, the same source gives the same code
 * and knows its lines. For app.exe+0x1234 ask that exe
 *
 *     addr2line -f -e app.exe 0x140001234     (0x401234 if it is 32-bit)
 * -------------------------------------------------------------------------*/
static const char *webview_steps[16];
static unsigned webview_step_count = 0;
static char webview_crash_path[MAX_PATH];

/* a breadcrumb: a string literal naming what is about to happen */
static void webview_step(const char *what) {
  webview_steps[webview_step_count++ & 15] = what;
}

static void webview_crash_where(FILE *f, const void *address) {
  HMODULE module = NULL;
  char name[MAX_PATH];
  const char *base;
  MEMORY_BASIC_INFORMATION mem;
  /* the module an address is in: where its allocation starts (unlike
     GetModuleHandleExA, this is there on Windows 2000 too) */
  if (VirtualQuery(address, &mem, sizeof(mem)) == sizeof(mem)) {
    module = (HMODULE)mem.AllocationBase;
  }
  if ((module != NULL) && (GetModuleFileNameA(module, name, MAX_PATH) > 0)) {
    base = strrchr(name, '\\');
    fprintf(f, "%s+0x%lx", (base != NULL) ? base + 1 : name,
            (unsigned long)((const char *)address - (const char *)module));
  } else {
    fprintf(f, "%p", address);
  }
}

static LONG WINAPI webview_crash_filter(EXCEPTION_POINTERS *e) {
  FILE *f;
  unsigned i, n;
  if ((e == NULL) || (webview_crash_path[0] == 0)) {
    return EXCEPTION_CONTINUE_SEARCH;
  }
  f = fopen(webview_crash_path, "w");
  if (f == NULL) {
    return EXCEPTION_CONTINUE_SEARCH;
  }
  fprintf(f, "exception 0x%08lx at ",
          (unsigned long)e->ExceptionRecord->ExceptionCode);
  webview_crash_where(f, e->ExceptionRecord->ExceptionAddress);
  if ((e->ExceptionRecord->ExceptionCode == EXCEPTION_ACCESS_VIOLATION) &&
      (e->ExceptionRecord->NumberParameters >= 2)) {
    fprintf(f, ", %s %p",
            e->ExceptionRecord->ExceptionInformation[0] == 0   ? "reading"
            : e->ExceptionRecord->ExceptionInformation[0] == 8 ? "executing"
                                                                : "writing",
            (void *)e->ExceptionRecord->ExceptionInformation[1]);
  }
  fputs("\n\nstack:\n", f);
#if defined(_M_X64) || defined(__x86_64__)
  {
    CONTEXT ctx = *e->ContextRecord;
    for (i = 0; (i < 40) && (ctx.Rip != 0); i++) {
      DWORD64 image = 0, frame = 0;
      PVOID handler = NULL;
      PRUNTIME_FUNCTION fn = RtlLookupFunctionEntry(ctx.Rip, &image, NULL);
      fputs("  ", f);
      webview_crash_where(f, (const void *)ctx.Rip);
      fputc('\n', f);
      if (fn == NULL) { /* a leaf: the return address is on top */
        ctx.Rip = *(DWORD64 *)ctx.Rsp;
        ctx.Rsp += 8;
      } else {
        RtlVirtualUnwind(0 /* UNW_FLAG_NHANDLER */, image, ctx.Rip, fn, &ctx,
                         &handler, &frame, NULL);
      }
    }
  }
#else
  {
    /* XP and newer have it; looked up so the exe still starts on 2000 */
    typedef USHORT(WINAPI * CaptureFn)(ULONG, ULONG, PVOID *, PULONG);
    CaptureFn capture = (CaptureFn)GetProcAddress(
        GetModuleHandleA("kernel32.dll"), "RtlCaptureStackBackTrace");
    void *frames[40];
    n = (capture != NULL) ? capture(0, 40, frames, NULL) : 0;
    for (i = 0; i < n; i++) {
      fputs("  ", f);
      webview_crash_where(f, frames[i]);
      fputc('\n', f);
    }
  }
#endif
  fputs("\nlast steps, oldest first:\n", f);
  n = (webview_step_count < 16) ? webview_step_count : 16;
  for (i = webview_step_count - n; i != webview_step_count; i++) {
    const char *step = webview_steps[i & 15];
    fprintf(f, "  %s\n", (step != NULL) ? step : "?");
  }
  fclose(f);
  return EXCEPTION_CONTINUE_SEARCH; /* and Windows reports it as usual */
}

WEBVIEW_API int webview_crash_file(const char *name) {
  if (webview_beside_exe(webview_crash_path, sizeof(webview_crash_path),
                         name) != 0) {
    webview_crash_path[0] = 0;
    return -1;
  }
  SetUnhandledExceptionFilter(webview_crash_filter);
  return 0;
}

/* Pass extra command line switches to the browser, e.g. "--disable-gpu" to
   take the GPU compositor out of the picture. The WebView2 runtime reads this
   environment variable itself; it has to be set before the environment is
   created, so call this BEFORE webview_init(). */
WEBVIEW_API int webview_set_browser_arguments(const char *args) {
  char buffer[512];
  if (!SetEnvironmentVariableA("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", args)) {
    return -1;
  }
  snprintf(buffer, sizeof(buffer), "browser arguments: %s",
           (args != NULL) ? args : "(cleared)");
  webview_print_log(buffer);
  return 0;
}

/* Build a file:/// url for a file sitting next to the executable, so an app
   works no matter what the current directory happens to be. Returns buffer,
   or NULL if the path did not fit. The folder's name may have any letters in
   it, and % and #, which mean something else in a url; `relative` is part of
   a url already, so "page.html#top" works. */
WEBVIEW_API char *webview_local_url(char *buffer, size_t size,
                                    const char *relative) {
  WCHAR path[MAX_PATH];
  WCHAR *last;
  char *folder;
  const char *s;
  size_t n = 8; /* "file:///" */
  DWORD len = GetModuleFileNameW(NULL, path, MAX_PATH);
  if ((buffer == NULL) || (relative == NULL) || (len == 0) ||
      (len >= MAX_PATH)) {
    return NULL;
  }
  last = wcsrchr(path, L'\\');
  if (last == NULL) {
    return NULL;
  }
  last[1] = L'\0';
  folder = webview_from_utf16(path);
  if (folder == NULL) {
    return NULL;
  }
  if (size > n) {
    memcpy(buffer, "file:///", n);
  }
  for (s = folder; (*s != '\0') && (n + 4 < size); s++) {
    if ((*s == '%') || (*s == '#')) {
      n += (size_t)sprintf(buffer + n, "%%%02X", (unsigned char)*s);
    } else {
      buffer[n++] = (*s == '\\') ? '/' : *s;
    }
  }
  if ((*s != '\0') || (n + strlen(relative) >= size)) {
    GlobalFree(folder);
    return NULL;
  }
  GlobalFree(folder);
  for (s = relative; *s != '\0'; s++) {
    buffer[n++] = (*s == '\\') ? '/' : *s;
  }
  buffer[n] = '\0';
  return buffer;
}
