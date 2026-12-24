/* ---------------------------------------------------------------------------
 * wv_guest_common.inl - the <webview> tag, what is the same everywhere
 *
 * The JavaScript of the tag, taking its messages apart, and who may use it.
 * The guests themselves are native surfaces: wv_guest.inl on Windows,
 * webkit/wk_guest.inl on Linux and macOS.
 *
 * Included by webview.h. Not meant to be compiled on its own.
 * -------------------------------------------------------------------------*/

#include "WV_GUEST_JS.H"

#define WVG_PREFIX "__wvg\x1f"
#define WVG_AGENT_PREFIX "__wvga\x1f"

/* The name a guest's storage goes by: its partition attribute, or the host
   name of its page. WebView2's profile names may only use a small alphabet
   and 64 characters, and on the others it is a folder; `out` has 65. */
static void wvg_partition_name(char *out, const char *partition,
                               const char *src) {
  const char *p;
  size_t i = 0;
  if ((partition != NULL) && (partition[0] != '\0')) {
    p = partition;
  } else if (src != NULL) {
    /* no partition: one per host name, so every site has its own jar */
    p = strstr(src, "://");
    p = (p != NULL) ? p + 3 : src;
    if (strncmp(p, "www.", 4) == 0) {
      p += 4;
    }
  } else {
    p = "guest";
  }
  for (; (*p != '\0') && (i < 64); p++) {
    char c = *p;
    if ((c == '/') || (c == ':') || (c == '?') || (c == '#')) {
      if (partition == NULL || partition[0] == '\0') {
        break; /* end of the host name */
      }
    }
    if (((c >= 'a') && (c <= 'z')) || ((c >= 'A') && (c <= 'Z')) ||
        ((c >= '0') && (c <= '9')) || (c == '-') || (c == '_') ||
        (c == '.')) {
      out[i++] = c;
    } else {
      out[i++] = '_';
    }
  }
  /* WebView2 refuses a name ending in '.' or ' ', and "default" (in any
     case) IS the host's own profile - either would quietly put the guest in
     the host's storage, so neither is allowed through */
  while ((i > 0) && ((out[i - 1] == '.') || (out[i - 1] == ' '))) {
    i--;
  }
  out[i] = '\0';
  if (i == 0) {
    strcpy(out, "guest");
  } else if (webview_strnicmp(out, "default", 8) == 0) {
    strcpy(out, "guest-default");
  }
}

/* n integers with commas between them, as sscanf("%d,%d,...") reads them:
   how many there were, and *end just after the last. Not sscanf itself:
   MinGW's own scanf comes with it, and that needs _strtoi64, which the
   msvcrt.dll of Windows 2000 does not have - the exe would not start. */
static int wvg_read_ints(const char *p, int *v, int n, const char **end) {
  int i;
  for (i = 0; i < n; i++) {
    char *after;
    long x;
    if (i > 0) {
      if (*p != ',') {
        break;
      }
      p++;
    }
    x = strtol(p, &after, 10);
    if (after == p) {
      break;
    }
    v[i] = (int)x;
    p = after;
  }
  if (end != NULL) {
    *end = p;
  }
  return i;
}

/* for data: addresses. malloc'ed */
static char *wvg_base64(const unsigned char *p, size_t n) {
  static const char tbl[] =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  size_t out_n = ((n + 2) / 3) * 4;
  char *out = (char *)malloc(out_n + 1);
  size_t i;
  size_t j = 0;
  if (out == NULL) {
    return NULL;
  }
  for (i = 0; i + 2 < n; i += 3) {
    unsigned long v = ((unsigned long)p[i] << 16) |
                      ((unsigned long)p[i + 1] << 8) | p[i + 2];
    out[j++] = tbl[(v >> 18) & 63];
    out[j++] = tbl[(v >> 12) & 63];
    out[j++] = tbl[(v >> 6) & 63];
    out[j++] = tbl[v & 63];
  }
  if (i < n) {
    unsigned long v = (unsigned long)p[i] << 16;
    if (i + 1 < n) {
      v |= (unsigned long)p[i + 1] << 8;
    }
    out[j++] = tbl[(v >> 18) & 63];
    out[j++] = tbl[(v >> 12) & 63];
    out[j++] = (i + 1 < n) ? tbl[(v >> 6) & 63] : '=';
    out[j++] = '=';
  }
  out[j] = '\0';
  return out;
}

/* --------------------------------------------------------------------------
 * Requests from the host page
 *
 *   __wvg \x1f op \x1f id \x1f req \x1f arg1 \x1f arg2 ... \x1f last
 *
 * The LAST argument of every op is taken verbatim to the end of the string,
 * so a script can contain any character at all.
 * ------------------------------------------------------------------------*/

/* "1.25" -> 1.25 whatever the C locale says the decimal point is (atof
   would read "1.25" as 1 in a comma locale after setlocale(LC_ALL, "")). */
static double wvg_parse_number(const char *s) {
  double v = 0.0;
  double scale = 0.1;
  if ((s == NULL) || (*s == '\0')) {
    return 1.0;
  }
  while ((*s >= '0') && (*s <= '9')) {
    v = v * 10.0 + (double)(*s++ - '0');
  }
  if (*s == '.') {
    s++;
    while ((*s >= '0') && (*s <= '9')) {
      v += (double)(*s++ - '0') * scale;
      scale /= 10.0;
    }
  }
  return v;
}

/* Split off up to `max` fields; the last one keeps the rest of the string. */
static int wvg_split(char *s, char **fields, int max) {
  int n = 0;
  while ((s != NULL) && (n < max)) {
    fields[n++] = s;
    if (n == max) {
      break;
    }
    s = strchr(s, '\x1f');
    if (s != NULL) {
      *s++ = '\0';
    }
  }
  return n;
}

/* --------------------------------------------------------------------------
 * Which host pages may use the tag
 *
 * A <webview> can open any site in any partition and read it back, so only
 * YOUR pages get to create one. By default that is anything local:
 * file://, about:blank (webview_set_html), data:, a folder served with
 * webview_serve_folder(), and http(s) on localhost / 127.0.0.1 / [::1]. If
 * your app's UI comes from somewhere else, allow
 * it with webview_guest_allow_origin("https://app.example.com"). If the main
 * window ever shows a remote site, that site cannot touch the tag.
 * ------------------------------------------------------------------------*/
static char **wvg_origins = NULL;
static int wvg_origin_count = 0;
static int wvg_allow_any_origin = 0;

WEBVIEW_API int webview_guest_allow_origin(const char *origin) {
  char **grown;
  if ((origin == NULL) || (origin[0] == '\0')) {
    return -1;
  }
  if (strcmp(origin, "*") == 0) {
    wvg_allow_any_origin = 1; /* only if you really mean it */
    return 0;
  }
  grown = (char **)realloc(wvg_origins,
                           sizeof(char *) * (size_t)(wvg_origin_count + 1));
  if (grown == NULL) {
    return -1;
  }
  wvg_origins = grown;
  wvg_origins[wvg_origin_count] = webview_strdup(origin);
  if (wvg_origins[wvg_origin_count] == NULL) {
    return -1;
  }
  wvg_origin_count++;
  return 0;
}

/* "https://host[:port]" matches `url` exactly up to the origin's end */
static int wvg_origin_matches(const char *url, const char *origin) {
  size_t n = strlen(origin);
  while ((n > 0) && (origin[n - 1] == '/')) {
    n--;
  }
  if (webview_strnicmp(url, origin, n) != 0) {
    return 0;
  }
  return (url[n] == '\0') || (url[n] == '/') || (url[n] == '?') ||
         (url[n] == '#');
}

static int wvg_is_local_host(const char *url) {
  const char *p = strstr(url, "://");
  const char *hosts[] = {"localhost", "127.0.0.1", "[::1]"};
  int i;
  if (p == NULL) {
    return 0;
  }
  if ((webview_strnicmp(url, "http://", 7) != 0) &&
      (webview_strnicmp(url, "https://", 8) != 0)) {
    return 0;
  }
  p += 3;
  for (i = 0; i < 3; i++) {
    size_t n = strlen(hosts[i]);
    if ((webview_strnicmp(p, hosts[i], n) == 0) &&
        ((p[n] == '\0') || (p[n] == ':') || (p[n] == '/'))) {
      return 1;
    }
  }
  return 0;
}

static int wvg_origin_allowed(const char *url) {
  int i;
  if (wvg_allow_any_origin) {
    return 1;
  }
  if ((url == NULL) || (url[0] == '\0')) {
    return 0;
  }
  if ((webview_strnicmp(url, "file:", 5) == 0) || (webview_strnicmp(url, "about:", 6) == 0) ||
      (webview_strnicmp(url, "data:", 5) == 0) || wvg_is_local_host(url)) {
    return 1;
  }
  /* the folder webview_serve_folder() serves holds your pages, nobody
     else's: that origin exists only inside this program */
  if ((webview_serve_origin()[0] != '\0') &&
      wvg_origin_matches(url, webview_serve_origin())) {
    return 1;
  }
  for (i = 0; i < wvg_origin_count; i++) {
    if (wvg_origin_matches(url, wvg_origins[i])) {
      return 1;
    }
  }
  return 0;
}
