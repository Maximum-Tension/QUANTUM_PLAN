/* ---------------------------------------------------------------------------
 * wv_loader.inl - finding WebView2 and starting it
 *
 * Microsoft's way in is WebView2Loader.dll, a small dll every app ships with
 * itself. This file does that dll's job, so there is nothing to ship, embed,
 * extract or map from memory. The WebView2 that is on the PC is enough.
 *
 * WHAT A LOADER DOES, step by step:
 *
 *   1. Settings: the WEBVIEW2_* environment variables, then the policies
 *      under Software\Policies\Microsoft\Edge\WebView2.
 *   2. Finds the runtime. Edge's updater writes the folder of every WebView2
 *      to the registry: the value "EBWebView" of
 *      Software\Microsoft\EdgeUpdate\ClientState\{...}, one key per channel.
 *   3. Loads <folder>\EBWebView\<x64|x86|arm64>\EmbeddedBrowserWebView.dll,
 *      the client half of WebView2, and calls the one function it exports for
 *      this, CreateWebViewEnvironmentWithOptionsInternal. What comes back
 *      through the handler is the ordinary ICoreWebView2Environment.
 *
 * EDGE IS ENOUGH TOO. A PC can have Microsoft Edge and no WebView2 Runtime:
 * Windows 8 and 8.1, Windows 10 LTSC, a server. The two are one product in
 * two boxes, and Edge's installer unpacks the whole box, msedgewebview2.exe
 * included, into <Program Files (x86)>\Microsoft\EdgeCore\<version> before it
 * links the browser's files to where the browser is. That folder is a
 * complete WebView2. Microsoft's loader does not look there; this one does,
 * so the order is:
 *
 *   the folder you named   (WEBVIEW2_BROWSER_EXECUTABLE_FOLDER, a policy)
 *   the WebView2 Runtime   (stable, then a beta, dev or canary Edge)
 *   EdgeCore               (Edge alone)
 *
 * If one of them is there but does not start, the next one is tried, and
 * after the last one the IE fallback takes over (or not: see wv_policy.inl).
 * Microsoft supports apps on the runtime, not on what Edge brings along, so
 * have your installer add the runtime when it can. This is for when it did
 * not. WEBVIEW2_WIN32_DISABLE_AUTO_DETECT=1 leaves EdgeCore out.
 *
 * What does NOT work is Edge's own folder, ...\Edge\Application\<version>: the
 * client dll looks at its own path and refuses that one. Except in a mode
 * called Edge view, which is not for this: it shows the page in the user's
 * own Edge, with their profile, their cookies and everything they are signed
 * in to. An app has no business there, so this library does not use it.
 *
 * webview_backend_info() says which WebView2 it was and where it is; the log
 * says what was looked at and passed over. tools/webview2_places.c prints
 * the list for a PC and can try each one.
 *
 * Included by webview.h. Not meant to be compiled on its own.
 * -------------------------------------------------------------------------*/

#if defined(_M_ARM64) || defined(__aarch64__)
#define WEBVIEW2_ARCH_DIR "arm64"
#define WEBVIEW2_ARCH_DIR_W L"arm64"
#elif defined(_WIN64)
#define WEBVIEW2_ARCH_DIR "x64"
#define WEBVIEW2_ARCH_DIR_W L"x64"
#else
#define WEBVIEW2_ARCH_DIR "x86"
#define WEBVIEW2_ARCH_DIR_W L"x86"
#endif

/* Inside a WebView2 folder: the dll we load, and the browser it starts. */
#define WEBVIEW2_CLIENT_DLL                                                    \
  L"EBWebView\\" WEBVIEW2_ARCH_DIR_W L"\\EmbeddedBrowserWebView.dll"
#define WEBVIEW2_BROWSER_EXE L"msedgewebview2.exe"

/* In EdgeUpdate's part of the registry: what is installed, by GUID. */
#define WEBVIEW2_KEY_STATE L"Software\\Microsoft\\EdgeUpdate\\ClientState\\"
#define WEBVIEW2_KEY_EDGE                                                      \
  L"Software\\Microsoft\\EdgeUpdate\\Clients\\"                                \
  L"{56EB18F8-B008-4CBD-B6D2-8C97FE7E9062}"
#define WEBVIEW2_KEY_POLICY L"Software\\Policies\\Microsoft\\Edge\\WebView2\\"

#ifndef KEY_WOW64_32KEY
#define KEY_WOW64_32KEY 0x0200
#endif

/* ------------------------------------------------------------ what it found */

static char webview2_diagnostic[768] = "WebView2: not initialized yet";

static const char *WebView2Diagnostic(void) {
  return webview2_diagnostic;
}

static void webview2_setDiag(const char *format, ...) {
  va_list ap;
  va_start(ap, format);
  vsnprintf(webview2_diagnostic, sizeof(webview2_diagnostic), format, ap);
  va_end(ap);
  webview2_diagnostic[sizeof(webview2_diagnostic) - 1] = '\0';
  webview_print_log(webview2_diagnostic);
}

/* One line to the log: `what`, then a path. */
static void webview2_log_path(const char *what, const WCHAR *path) {
  char line[WEBVIEW_PATH_MAX * 3 + 128];
  size_t n;
  snprintf(line, sizeof(line), "WebView2: %s ", what);
  n = strlen(line);
  if (WideCharToMultiByte(CP_UTF8, 0, path, -1, line + n,
                          (int)(sizeof(line) - n), NULL, NULL) > 0) {
    webview_print_log(line);
  }
}

/* How the client dll is told what it is part of. */
enum {
  WEBVIEW2_KIND_INSTALLED = 0, /* the runtime, or a preview Edge          */
  WEBVIEW2_KIND_FOLDER = 1     /* a folder with a complete WebView2 in it */
};

/* A WebView2 on this PC. */
typedef struct {
  WCHAR folder[WEBVIEW_PATH_MAX]; /* ...\159.0.4402.72, no EBWebView        */
  char version[64];               /* "159.0.4402.72", "160.0.4430.1 beta"   */
  const char *from;               /* "the WebView2 Runtime", for the log    */
  int kind;                       /* WEBVIEW2_KIND_*                        */
} webview2_place;

#define WEBVIEW2_PLACES 16

static webview2_place webview2_places[WEBVIEW2_PLACES];
static int webview2_place_count = 0;
static int webview2_place_now = 0; /* the one in use                         */
static int webview2_place_tries = 0;

/* ---------------------------------------------------------------- versions */

/* "159.0.4402.72" -> four numbers. All four have to be there. Whatever comes
   after them (" beta") is ignored. */
static int webview2_parse_version(const WCHAR *s, unsigned long v[4]) {
  int i;
  for (i = 0; i < 4; i++) {
    unsigned long n = 0;
    if ((*s < L'0') || (*s > L'9')) {
      return 0;
    }
    while ((*s >= L'0') && (*s <= L'9')) {
      n = n * 10 + (unsigned long)(*s++ - L'0');
    }
    v[i] = n;
    if (i < 3) {
      if (*s != L'.') {
        return 0;
      }
      s++;
    }
  }
  return 1;
}

/* <0, 0 or >0, like strcmp */
static int webview2_compare_versions(const unsigned long a[4],
                                     const unsigned long b[4]) {
  int i;
  for (i = 0; i < 4; i++) {
    if (a[i] != b[i]) {
      return (a[i] < b[i]) ? -1 : 1;
    }
  }
  return 0;
}

/* The first WebView2 with the final API. Older ones speak a preview of it. */
static int webview2_version_ok(const unsigned long v[4]) {
  static const unsigned long oldest[4] = {86, 0, 616, 0};
  return webview2_compare_versions(v, oldest) >= 0;
}

/* ------------------------------------------------------ files and registry */

static int webview2_has_file(const WCHAR *folder, const WCHAR *name) {
  WCHAR path[WEBVIEW_PATH_MAX + 64];
  DWORD attributes;
  if (!wvp_fmt(path, WEBVIEW_PATH_MAX + 64, L"%ls\\%ls", folder, name)) {
    return 0;
  }
  attributes = GetFileAttributesW(path);
  return (attributes != INVALID_FILE_ATTRIBUTES) &&
         !(attributes & FILE_ATTRIBUTE_DIRECTORY);
}

/* A value as text; a DWORD becomes its decimal digits. `view` is 0 or
   KEY_WOW64_32KEY - Edge's updater is a 32-bit program, so on 64-bit Windows
   its keys are in the 32-bit half of the registry. */
static int webview2_reg(HKEY root, const WCHAR *key, const WCHAR *name,
                        REGSAM view, WCHAR *out, DWORD chars) {
  HKEY hKey;
  DWORD type = 0;
  DWORD number = 0;
  DWORD size = (chars - 1) * sizeof(WCHAR);
  LONG r;
  if (RegOpenKeyExW(root, key, 0, KEY_QUERY_VALUE | view, &hKey) !=
      ERROR_SUCCESS) {
    return 0;
  }
  r = RegQueryValueExW(hKey, name, NULL, &type, (BYTE *)out, &size);
  RegCloseKey(hKey);
  if (r != ERROR_SUCCESS) {
    return 0;
  }
  if ((type == REG_DWORD) && (size == sizeof(number))) {
    memcpy(&number, out, sizeof(number));
    return wvp_fmt(out, chars, L"%lu", (unsigned long)number);
  }
  if (type != REG_SZ) {
    return 0;
  }
  out[size / sizeof(WCHAR)] = L'\0'; /* the registry need not terminate it */
  return out[0] != L'\0';
}

/* ---------------------------------------------------------------- settings */

static int webview2_env(const WCHAR *name, WCHAR *out, DWORD chars) {
  DWORD n = GetEnvironmentVariableW(name, out, chars);
  if ((n == 0) || (n >= chars)) {
    out[0] = L'\0';
    return 0;
  }
  return 1;
}

/* The names a policy can be written for: this app's Application User Model
   ID if it has one, the name of the exe, and "*" for every app. */
static int webview2_app_id(WCHAR *out, UINT32 chars) {
  typedef LONG(WINAPI * CurrentIdFn)(UINT32 *, PWSTR); /* Windows 8, packaged */
  typedef HRESULT(WINAPI * ExplicitIdFn)(PWSTR *);     /* Windows 7           */
  HMODULE kernel32 = GetModuleHandleA("kernel32.dll");
  HMODULE shell32 = GetModuleHandleA("shell32.dll");
  CurrentIdFn current =
      (kernel32 != NULL) ? (CurrentIdFn)(void *)GetProcAddress(
                               kernel32, "GetCurrentApplicationUserModelId")
                         : NULL;
  ExplicitIdFn explicit_id =
      (shell32 != NULL)
          ? (ExplicitIdFn)(void *)GetProcAddress(
                shell32, "GetCurrentProcessExplicitAppUserModelID")
          : NULL;
  PWSTR id = NULL;
  int ok = 0;
  if ((current != NULL) && (current(&chars, out) == ERROR_SUCCESS)) {
    return 1;
  }
  if ((explicit_id != NULL) && SUCCEEDED(explicit_id(&id)) && (id != NULL)) {
    ok = wvp_fmt(out, chars, L"%ls", id);
    CoTaskMemFree(id);
  }
  return ok;
}

static int webview2_policy(const WCHAR *name, WCHAR *out, DWORD chars) {
  static const HKEY roots[2] = {HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER};
  WCHAR key[128];
  WCHAR id[256];
  WCHAR exe[WEBVIEW_PATH_MAX];
  const WCHAR *exe_name;
  DWORD n;
  int has_id;
  int i;
  if (!wvp_fmt(key, 128, WEBVIEW2_KEY_POLICY L"%ls", name)) {
    return 0;
  }
  has_id = webview2_app_id(id, 256);
  n = GetModuleFileNameW(NULL, exe, WEBVIEW_PATH_MAX);
  exe[(n < WEBVIEW_PATH_MAX) ? n : WEBVIEW_PATH_MAX - 1] = L'\0';
  exe_name = wcsrchr(exe, L'\\');
  exe_name = (exe_name != NULL) ? exe_name + 1 : exe;
  for (i = 0; i < 2; i++) { /* the machine's policy beats the user's */
    if ((has_id && webview2_reg(roots[i], key, id, 0, out, chars)) ||
        webview2_reg(roots[i], key, exe_name, 0, out, chars) ||
        webview2_reg(roots[i], key, L"*", 0, out, chars)) {
      return 1;
    }
  }
  out[0] = L'\0';
  return 0;
}

/* The environment first, then the policy of the same meaning. */
static int webview2_setting(const WCHAR *env, const WCHAR *policy, WCHAR *out,
                            DWORD chars) {
  return webview2_env(env, out, chars) || webview2_policy(policy, out, chars);
}

/* ------------------------------------------------------------- the list */

/* Put a folder on the list if there is a WebView2 of our architecture in it.
   `version` NULL: ask the dll. Returns 1 if it is on the list. */
static int webview2_add_place(const WCHAR *folder, int kind,
                              const WCHAR *version, const char *channel,
                              const char *from) {
  webview2_place *place;
  int i;
  if (!webview2_has_file(folder, WEBVIEW2_CLIENT_DLL)) {
    webview2_log_path("no " WEBVIEW2_ARCH_DIR " WebView2 in", folder);
    return 0;
  }
  for (i = 0; i < webview2_place_count; i++) {
    if ((webview2_places[i].kind == kind) &&
        (_wcsicmp(webview2_places[i].folder, folder) == 0)) {
      return 1; /* two registry keys can name the same folder */
    }
  }
  if (webview2_place_count >= WEBVIEW2_PLACES) {
    return 0;
  }
  place = &webview2_places[webview2_place_count];
  ZeroMemory(place, sizeof(*place));
  if (!wvp_fmt(place->folder, WEBVIEW_PATH_MAX, L"%ls", folder)) {
    return 0;
  }
  if (version != NULL) {
    snprintf(place->version, sizeof(place->version), "%ls%s%s", version,
             (channel[0] != '\0') ? " " : "", channel);
  }
  place->kind = kind;
  place->from = from;
  webview2_place_count++;
  return 1;
}

/* The product version in the dll's resources, for a folder whose name does
   not say. version.dll is only needed for this, so it is not linked. */
static void webview2_ask_version(webview2_place *place) {
  typedef DWORD(WINAPI * SizeFn)(LPCWSTR, LPDWORD);
  typedef BOOL(WINAPI * InfoFn)(LPCWSTR, DWORD, DWORD, LPVOID);
  typedef BOOL(WINAPI * QueryFn)(LPCVOID, LPCWSTR, LPVOID *, PUINT);
  WCHAR dll[WEBVIEW_PATH_MAX + 64];
  HMODULE version;
  SizeFn get_size;
  InfoFn get_info;
  QueryFn query;
  VS_FIXEDFILEINFO *fixed = NULL;
  void *info = NULL;
  UINT length = 0;
  DWORD handle = 0;
  DWORD size;
  if ((place->version[0] != '\0') ||
      !wvp_fmt(dll, WEBVIEW_PATH_MAX + 64, L"%ls\\" WEBVIEW2_CLIENT_DLL,
               place->folder)) {
    return;
  }
  version = LoadLibraryA("version.dll");
  if (version == NULL) {
    return;
  }
  get_size = (SizeFn)(void *)GetProcAddress(version, "GetFileVersionInfoSizeW");
  get_info = (InfoFn)(void *)GetProcAddress(version, "GetFileVersionInfoW");
  query = (QueryFn)(void *)GetProcAddress(version, "VerQueryValueW");
  if ((get_size != NULL) && (get_info != NULL) && (query != NULL)) {
    size = get_size(dll, &handle);
    info = (size > 0) ? malloc(size) : NULL;
    if ((info != NULL) && get_info(dll, 0, size, info) &&
        query(info, L"\\", (LPVOID *)&fixed, &length) && (fixed != NULL) &&
        (length >= sizeof(*fixed))) {
      snprintf(place->version, sizeof(place->version), "%u.%u.%u.%u",
               (unsigned)HIWORD(fixed->dwProductVersionMS),
               (unsigned)LOWORD(fixed->dwProductVersionMS),
               (unsigned)HIWORD(fixed->dwProductVersionLS),
               (unsigned)LOWORD(fixed->dwProductVersionLS));
    }
    free(info);
  }
  FreeLibrary(version);
}

/* ------------------------------------------------- a folder somebody named */

/* The folder from the environment or a policy. Relative to the exe unless it
   starts with a drive or a server. Then nothing else is considered: whoever
   named it wants that one, or to hear that it does not work. */
static int webview2_find_named(void) {
  WCHAR name[WEBVIEW_PATH_MAX];
  WCHAR folder[WEBVIEW_PATH_MAX];
  WCHAR exe[WEBVIEW_PATH_MAX];
  WCHAR *slash;
  DWORD n;
  size_t length;
  if (!webview2_setting(L"WEBVIEW2_BROWSER_EXECUTABLE_FOLDER",
                        L"BrowserExecutableFolder", name, WEBVIEW_PATH_MAX)) {
    return 0;
  }
  length = wcslen(name);
  while ((length > 1) && (name[length - 1] == L'\\')) {
    name[--length] = L'\0';
  }
  if ((name[1] == L':') || ((name[0] == L'\\') && (name[1] == L'\\'))) {
    wvp_fmt(folder, WEBVIEW_PATH_MAX, L"%ls", name);
  } else {
    n = GetModuleFileNameW(NULL, exe, WEBVIEW_PATH_MAX);
    exe[(n < WEBVIEW_PATH_MAX) ? n : WEBVIEW_PATH_MAX - 1] = L'\0';
    slash = wcsrchr(exe, L'\\');
    if (slash != NULL) {
      *slash = L'\0';
    }
    wvp_fmt(folder, WEBVIEW_PATH_MAX, L"%ls\\%ls", exe, name);
  }
  webview2_log_path("a folder was named:", folder);
  webview2_add_place(folder, WEBVIEW2_KIND_FOLDER, NULL, "",
                     "the folder you named");
  return 1;
}

/* ------------------------------------------------------------- the runtime */

/* What Microsoft's loader looks for, in the same order. "Stable" is the
   WebView2 Runtime; the others are preview versions of Edge, which bring a
   WebView2 of their own. */
static const struct {
  const WCHAR *guid;
  const WCHAR *package; /* the same thing as an MSIX package */
  const char *name;
} webview2_channels[5] = {
    {L"{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}",
     L"Microsoft.WebView2Runtime.Stable_8wekyb3d8bbwe", ""},
    {L"{2CD8A007-E189-409D-A2C8-9AF4EF3C72AA}",
     L"Microsoft.WebView2Runtime.Beta_8wekyb3d8bbwe", "beta"},
    {L"{0D50BFEC-CD6A-4F9A-964C-C7416E3ACB10}",
     L"Microsoft.WebView2Runtime.Dev_8wekyb3d8bbwe", "dev"},
    {L"{65C35B14-6C1D-4122-AC46-7148CC9D6497}",
     L"Microsoft.WebView2Runtime.Canary_8wekyb3d8bbwe", "canary"},
    {L"{BE59E8FD-089A-411B-A3B0-051D9E417818}",
     L"Microsoft.WebView2Runtime.Internal_8wekyb3d8bbwe", "internal"}};

/* "0, 2" -> channels 0 and 2 as bits. All of them if it is not a list of
   channel numbers. */
static unsigned webview2_channel_list(const WCHAR *s) {
  unsigned bits = 0;
  for (;;) {
    while (*s == L' ') {
      s++;
    }
    if ((*s < L'0') || (*s > L'4')) {
      return 0x1f;
    }
    bits |= 1u << (*s++ - L'0');
    while (*s == L' ') {
      s++;
    }
    if (*s == L'\0') {
      return bits;
    }
    if (*s++ != L',') {
      return 0x1f;
    }
  }
}

static void webview2_find_registered(HKEY root, int channel) {
  WCHAR key[128];
  WCHAR folder[WEBVIEW_PATH_MAX];
  const WCHAR *version;
  unsigned long v[4];
  if (!wvp_fmt(key, 128, WEBVIEW2_KEY_STATE L"%ls",
               webview2_channels[channel].guid) ||
      !webview2_reg(root, key, L"EBWebView", KEY_WOW64_32KEY, folder,
                    WEBVIEW_PATH_MAX)) {
    return;
  }
  version = wcsrchr(folder, L'\\');
  if ((version == NULL) || !webview2_parse_version(version + 1, v)) {
    webview2_log_path("skipped, no version in its name:", folder);
    return;
  }
  if (!webview2_version_ok(v)) {
    webview2_log_path("skipped, too old:", folder);
    return;
  }
  webview2_add_place(folder, WEBVIEW2_KIND_INSTALLED, version + 1,
                     webview2_channels[channel].name,
                     (channel == 0) ? "the WebView2 Runtime"
                                    : "a preview version of Microsoft Edge");
}

/* An MSIX packaged app can name the runtime as a package it depends on. Then
   it is not in the registry but in the app's own package list. */
static void webview2_find_packaged(int channel) {
  typedef struct {
    UINT32 reserved;
    UINT32 architecture;
    USHORT version[4]; /* revision, build, minor, major */
    PWSTR name;
    PWSTR publisher;
    PWSTR resource_id;
    PWSTR publisher_id;
  } WV_PACKAGE_ID;
  typedef struct {
    UINT32 reserved;
    UINT32 flags;
    PWSTR path;
    PWSTR full_name;
    PWSTR family_name;
    WV_PACKAGE_ID id;
  } WV_PACKAGE_INFO;
  typedef LONG(WINAPI * PackageInfoFn)(UINT32, UINT32 *, BYTE *, UINT32 *);
  HMODULE kernel32 = GetModuleHandleA("kernel32.dll");
  PackageInfoFn package_info =
      (kernel32 != NULL) ? (PackageInfoFn)(void *)GetProcAddress(
                               kernel32, "GetCurrentPackageInfo")
                         : NULL;
  WV_PACKAGE_INFO *list;
  WCHAR version[64];
  unsigned long v[4];
  UINT32 size = 0;
  UINT32 count = 0;
  UINT32 i;
  int k;
  /* 1 = the framework packages; fails at once for an app without a package */
  if ((package_info == NULL) ||
      (package_info(1, &size, NULL, &count) != ERROR_INSUFFICIENT_BUFFER)) {
    return;
  }
  list = (WV_PACKAGE_INFO *)malloc(size);
  if (list == NULL) {
    return;
  }
  if (package_info(1, &size, (BYTE *)list, &count) == ERROR_SUCCESS) {
    for (i = 0; i < count; i++) {
      if (_wcsicmp(list[i].family_name, webview2_channels[channel].package) !=
          0) {
        continue;
      }
      for (k = 0; k < 4; k++) {
        v[k] = list[i].id.version[3 - k];
      }
      wvp_fmt(version, 64, L"%lu.%lu.%lu.%lu", v[0], v[1], v[2], v[3]);
      if (webview2_version_ok(v)) {
        webview2_add_place(list[i].path, WEBVIEW2_KIND_INSTALLED, version,
                           webview2_channels[channel].name,
                           "a WebView2 Runtime package");
      }
      break;
    }
  }
  free(list);
}

static void webview2_find_runtime(void) {
  WCHAR value[64];
  unsigned wanted = 0x1f;
  int reversed = 0; /* the least stable first */
  int i;
  if (webview2_setting(L"WEBVIEW2_RELEASE_CHANNELS", L"ReleaseChannels", value,
                       64)) {
    wanted = webview2_channel_list(value);
  }
  if (webview2_setting(L"WEBVIEW2_CHANNEL_SEARCH_KIND", L"ChannelSearchKind",
                       value, 64) ||
      webview2_setting(L"WEBVIEW2_RELEASE_CHANNEL_PREFERENCE",
                       L"ReleaseChannelPreference", value, 64)) {
    reversed = (wcscmp(value, L"1") == 0);
  }
  for (i = 0; i < 5; i++) {
    int channel = reversed ? 4 - i : i;
    if (wanted & (1u << channel)) {
      webview2_find_registered(HKEY_LOCAL_MACHINE, channel);
      webview2_find_registered(HKEY_CURRENT_USER, channel);
      webview2_find_packaged(channel);
    }
  }
}

/* ------------------------------------------------- the files Edge brings */

/* The newest <parent>\<version> that is a complete WebView2. During an
   update there are two, and the old folder can stay until a restart. */
static void webview2_add_newest(const WCHAR *parent, const char *from) {
  WIN32_FIND_DATAW found;
  WCHAR path[WEBVIEW_PATH_MAX];
  WCHAR best[WEBVIEW_PATH_MAX];
  unsigned long newest[4] = {0, 0, 0, 0};
  unsigned long v[4];
  HANDLE search;
  best[0] = L'\0';
  if (!wvp_fmt(path, WEBVIEW_PATH_MAX, L"%ls\\*", parent)) {
    return;
  }
  search = FindFirstFileW(path, &found);
  if (search == INVALID_HANDLE_VALUE) {
    return;
  }
  do {
    if ((found.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) &&
        webview2_parse_version(found.cFileName, v) && webview2_version_ok(v) &&
        (webview2_compare_versions(v, newest) > 0) &&
        wvp_fmt(path, WEBVIEW_PATH_MAX, L"%ls\\%ls", parent,
                found.cFileName) &&
        webview2_has_file(path, WEBVIEW2_CLIENT_DLL) &&
        webview2_has_file(path, WEBVIEW2_BROWSER_EXE)) {
      memcpy(newest, v, sizeof(newest));
      wcscpy(best, path);
    }
  } while (FindNextFileW(search, &found));
  FindClose(search);
  if (best[0] != L'\0') {
    webview2_add_place(best, WEBVIEW2_KIND_FOLDER, wcsrchr(best, L'\\') + 1,
                       "", from);
  }
}

/* `microsoft` is the folder ...\Microsoft that has Edge in it. */
static void webview2_add_edge(const WCHAR *microsoft) {
  WCHAR path[WEBVIEW_PATH_MAX];
  if (wvp_fmt(path, WEBVIEW_PATH_MAX, L"%ls\\EdgeCore", microsoft)) {
    webview2_add_newest(path, "Microsoft Edge (its shared files)");
  }
  /* a copy of Edge's folder under a name the client dll accepts: what one
     did by hand before, still found */
  if (wvp_fmt(path, WEBVIEW_PATH_MAX, L"%ls\\Edge-Application", microsoft)) {
    webview2_add_newest(path, "a copy of Microsoft Edge");
  }
}

static void webview2_find_edge(void) {
  static const HKEY roots[2] = {HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER};
  static const WCHAR *const bases[3] = {L"ProgramFiles(x86)", L"ProgramFiles",
                                        L"LOCALAPPDATA"};
  WCHAR folder[WEBVIEW_PATH_MAX];
  WCHAR base[WEBVIEW_PATH_MAX];
  WCHAR *slash;
  int i;
  int up;
  if (webview2_env(L"WEBVIEW2_WIN32_DISABLE_AUTO_DETECT", base, 16)) {
    return;
  }
  /* where the updater says Edge is: ...\Microsoft\Edge\Application */
  for (i = 0; i < 2; i++) {
    if (!webview2_reg(roots[i], WEBVIEW2_KEY_EDGE, L"location",
                      KEY_WOW64_32KEY, folder, WEBVIEW_PATH_MAX)) {
      continue;
    }
    for (up = 0; up < 2; up++) {
      slash = wcsrchr(folder, L'\\');
      if (slash != NULL) {
        *slash = L'\0';
      }
    }
    webview2_add_edge(folder);
  }
  /* and where it always is */
  for (i = 0; i < 3; i++) {
    if (webview2_env(bases[i], base, WEBVIEW_PATH_MAX) &&
        wvp_fmt(folder, WEBVIEW_PATH_MAX, L"%ls\\Microsoft", base)) {
      webview2_add_edge(folder);
    }
  }
}

/* Every WebView2 on this PC, best first. Returns how many there are. */
static int webview2_find(void) {
  int i;
  webview2_place_count = 0;
  webview2_place_now = 0;
  webview2_place_tries = 0;
  if (!webview2_find_named()) {
    webview2_find_runtime();
    webview2_find_edge();
  }
  for (i = 0; i < webview2_place_count; i++) {
    webview2_ask_version(&webview2_places[i]);
  }
  return webview2_place_count;
}

/* ------------------------------------------------------------- starting it */

typedef HRESULT(STDAPICALLTYPE *webview2_create_fn)(
    BOOLEAN /* use the version that is already running, if one is */,
    int /* WEBVIEW2_KIND_* */, PCWSTR /* user data folder */,
    IUnknown * /* ICoreWebView2EnvironmentOptions */,
    ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler *);

/* S_OK: the handler is called - before this returns, or later from the
   message loop. The dll stays loaded, everything WebView2 gives us lives in
   it. */
static HRESULT webview2_start_place(
    const webview2_place *place, PCWSTR user_data,
    ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler *handler) {
  WCHAR dll[WEBVIEW_PATH_MAX + 64];
  HMODULE client;
  webview2_create_fn create;
  if (!wvp_fmt(dll, WEBVIEW_PATH_MAX + 64, L"%ls\\" WEBVIEW2_CLIENT_DLL,
               place->folder)) {
    return HRESULT_FROM_WIN32(ERROR_FILENAME_EXCED_RANGE);
  }
  client = LoadLibraryW(dll);
  if (client == NULL) {
    DWORD error = GetLastError();
    return HRESULT_FROM_WIN32((error != 0) ? error : ERROR_MOD_NOT_FOUND);
  }
  create = (webview2_create_fn)(void *)GetProcAddress(
      client, "CreateWebViewEnvironmentWithOptionsInternal");
  if (create == NULL) {
    FreeLibrary(client);
    return HRESULT_FROM_WIN32(ERROR_PROC_NOT_FOUND);
  }
  return create(TRUE, place->kind, user_data, NULL, handler);
}

/* While a WebView2 is being tried, a dll that cannot load fails quietly
   instead of with a system message box ("Entry Point Not Found", "missing
   dll"): the next one is tried, or IE takes over. Returns the mode to put
   back. */
static UINT webview2_quiet_errors(void) {
  UINT mode = SetErrorMode(0);
  SetErrorMode(mode | SEM_FAILCRITICALERRORS | SEM_NOOPENFILEERRORBOX);
  return mode;
}

/* Say what is in use, for webview_backend_info(). */
static void webview2_describe_place(void) {
  const webview2_place *place = &webview2_places[webview2_place_now];
  char folder[WEBVIEW_PATH_MAX];
  if (WideCharToMultiByte(CP_UTF8, 0, place->folder, -1, folder,
                          sizeof(folder), NULL, NULL) == 0) {
    folder[0] = '\0';
  }
  webview2_setDiag("WebView2 %s from %s, %s",
                   (place->version[0] != '\0') ? place->version
                                               : "(unknown version)",
                   place->from, folder);
}

/* Start the WebView2 the list is at, or the next one that starts. Every one
   gets a second try, as in Microsoft's loader: the runtime may be in the
   middle of an update. */
static HRESULT webview2_start(
    PCWSTR user_data,
    ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler *handler) {
  WCHAR named[WEBVIEW_PATH_MAX];
  HRESULT hr = HRESULT_FROM_WIN32(ERROR_FILE_NOT_FOUND);
  if (webview2_setting(L"WEBVIEW2_USER_DATA_FOLDER", L"UserDataFolder", named,
                       WEBVIEW_PATH_MAX)) {
    user_data = named;
  }
  while (webview2_place_now < webview2_place_count) {
    const webview2_place *place = &webview2_places[webview2_place_now];
    if (webview2_place_tries < 2) {
      UINT mode = webview2_quiet_errors();
      webview2_place_tries++;
      hr = webview2_start_place(place, user_data, handler);
      SetErrorMode(mode);
      if (SUCCEEDED(hr)) {
        return hr;
      }
    } else {
      webview2_log_path("this one does not start:", place->folder);
      webview2_place_tries = 0;
      if (++webview2_place_now < webview2_place_count) {
        webview2_describe_place();
      }
    }
  }
  return hr;
}
