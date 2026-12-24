/* ---------------------------------------------------------------------------
 * wv_common.inl - what is the same on every platform
 *
 * JSON strings, webview_bind() and its answers, webview_emit(), and the
 * small calls built on webview_eval(). Nothing here knows which browser or
 * which system is behind the window. What it needs from them:
 *
 *     webview_eval(), webview_dispatch(), webview_print_log()
 *     webview_eval_answer()            for the page that is open this moment,
 *                                      even if another one is on its way, and
 *                                      not before what it was told earlier
 *     webview_on_ui_thread(w)          are we on the thread of the window?
 *     webview_bus_prefix()             a script to put in front of an event
 *     webview_install_one_binding()    make window.name(...) in the page
 *
 * Included by webview.h. Not meant to be compiled on its own.
 * -------------------------------------------------------------------------*/

static int webview_on_ui_thread(struct webview *w);
static const char *webview_bus_prefix(void);
static void webview_install_one_binding(struct webview *w, const char *name);
static int webview_eval_answer(struct webview *w, const char *js);

#define DEFAULT_URL                                                            \
  "data:text/"                                                                 \
  "html,%3C%21DOCTYPE%20html%3E%0A%3Chtml%20lang=%22en%22%3E%0A%3Chead%3E%"    \
  "3Cmeta%20charset=%22utf-8%22%3E%3Cmeta%20http-equiv=%22X-UA-Compatible%22%" \
  "20content=%22IE=edge%22%3E%3C%2Fhead%3E%0A%3Cbody%3E%3Cdiv%20id=%22app%22%" \
  "3E%3C%2Fdiv%3E%3Cscript%20type=%22text%2Fjavascript%22%3E%3C%2Fscript%3E%"  \
  "3C%2Fbody%3E%0A%3C%2Fhtml%3E"

#define CSS_INJECT_FUNCTION                                                    \
  "(function(e){var "                                                          \
  "t=document.createElement('style'),d=document.head||document."               \
  "getElementsByTagName('head')[0];t.setAttribute('type','text/"               \
  "css'),t.styleSheet?t.styleSheet.cssText=e:t.appendChild(document."          \
  "createTextNode(e)),d.appendChild(t)})"

WEBVIEW_API char *webview_json_escape(const char *s) {
  size_t n = 3; /* two quotes + terminator */
  size_t i;
  char *out;
  char *p;
  if (s == NULL) {
    s = "";
  }
  for (i = 0; s[i] != '\0'; i++) {
    unsigned char c = (unsigned char)s[i];
    if (c == '"' || c == '\\' || c == '\n' || c == '\r' || c == '\t' ||
        c == '\b' || c == '\f') {
      n += 2;
    } else if (c < 0x20) {
      n += 6;
    } else {
      n += 1;
    }
  }
  out = (char *)malloc(n);
  if (out == NULL) {
    return NULL;
  }
  p = out;
  *p++ = '"';
  for (i = 0; s[i] != '\0'; i++) {
    unsigned char c = (unsigned char)s[i];
    switch (c) {
    case '"':
      *p++ = '\\';
      *p++ = '"';
      break;
    case '\\':
      *p++ = '\\';
      *p++ = '\\';
      break;
    case '\n':
      *p++ = '\\';
      *p++ = 'n';
      break;
    case '\r':
      *p++ = '\\';
      *p++ = 'r';
      break;
    case '\t':
      *p++ = '\\';
      *p++ = 't';
      break;
    case '\b':
      *p++ = '\\';
      *p++ = 'b';
      break;
    case '\f':
      *p++ = '\\';
      *p++ = 'f';
      break;
    default:
      if (c < 0x20) {
        sprintf(p, "\\u%04x", (unsigned int)c);
        p += 6;
      } else {
        *p++ = (char)c;
      }
    }
  }
  *p++ = '"';
  *p = '\0';
  return out;
}

static const char *webview_serve_map(const char *url); /* wv_serve.inl */

/* What to navigate to: the default page for nothing, the served folder for
   a root path ("/index.html", see wv_serve.inl), anything else as it is. */
static const char *webview_check_url(const char *url) {
  if (url == NULL || strlen(url) == 0) {
    return DEFAULT_URL;
  }
  return webview_serve_map(url);
}

WEBVIEW_API void webview_debug(const char *format, ...) {
  char buf[4096];
  va_list ap;
  va_start(ap, format);
  vsnprintf(buf, sizeof(buf), format, ap);
  webview_print_log(buf);
  va_end(ap);
}

static int webview_js_encode(const char *s, char *esc, size_t n) {
  int r = 1; /* At least one byte for trailing zero */
  for (; *s; s++) {
    const unsigned char c = *s;
    if (c >= 0x20 && c < 0x80 && strchr("<>\\'\"", c) == NULL) {
      if (n > 0) {
        *esc++ = c;
        n--;
      }
      r++;
    } else {
      if (n > 0) {
        snprintf(esc, n, "\\x%02x", (int)c);
        esc += 4;
        n -= 4;
      }
      r += 4;
    }
  }
  return r;
}

/* strncmp that takes "HTTP" for "http". ASCII only, which is what schemes
   and host names are. */
static int webview_strnicmp(const char *a, const char *b, size_t n) {
  for (; n > 0; n--, a++, b++) {
    int x = (unsigned char)*a;
    int y = (unsigned char)*b;
    if ((x >= 'A') && (x <= 'Z')) {
      x += 'a' - 'A';
    }
    if ((y >= 'A') && (y <= 'Z')) {
      y += 'a' - 'A';
    }
    if ((x != y) || (x == 0)) {
      return x - y;
    }
  }
  return 0;
}

/* ------------------------------------------------------------------------
 * Bound functions
 *
 * Wire format, built by api.__call in the bootstrap:
 *
 *     __wv:<id>:<name length>:<name><arguments as a JSON array>
 *
 * The name is length prefixed so nothing has to be escaped and no JSON
 * parser is needed here - the arguments are handed to your callback as the
 * raw JSON text that follows.
 * ------------------------------------------------------------------------ */

static char *webview_strdup(const char *s) {
  size_t n;
  char *copy;
  if (s == NULL) {
    return NULL;
  }
  n = strlen(s) + 1;
  copy = (char *)malloc(n);
  if (copy != NULL) {
    memcpy(copy, s, n);
  }
  return copy;
}

WEBVIEW_API int webview_bind(struct webview *w, const char *name,
                             webview_bind_fn fn, void *userdata) {
  struct webview_binding *slot;
  int i;
  if ((w == NULL) || (name == NULL) || (fn == NULL)) {
    return -1;
  }
  /* rebinding a name replaces it */
  for (i = 0; i < w->priv.binding_count; i++) {
    if (strcmp(w->priv.bindings[i].name, name) == 0) {
      w->priv.bindings[i].fn = fn;
      w->priv.bindings[i].userdata = userdata;
      return 0;
    }
  }
  if (w->priv.binding_count == w->priv.binding_capacity) {
    int cap = (w->priv.binding_capacity == 0) ? 8 : w->priv.binding_capacity * 2;
    struct webview_binding *grown = (struct webview_binding *)realloc(
        w->priv.bindings, sizeof(struct webview_binding) * (size_t)cap);
    if (grown == NULL) {
      return -1;
    }
    w->priv.bindings = grown;
    w->priv.binding_capacity = cap;
  }
  slot = &w->priv.bindings[w->priv.binding_count];
  slot->name = webview_strdup(name);
  if (slot->name == NULL) {
    return -1;
  }
  slot->fn = fn;
  slot->userdata = userdata;
  w->priv.binding_count++;

  /* If the browser is not up yet this does nothing useful, but the controller
     callback calls webview_install_bindings() once it is. */
  webview_install_one_binding(w, name);
  return 0;
}

WEBVIEW_API int webview_unbind(struct webview *w, const char *name) {
  int i;
  if ((w == NULL) || (name == NULL)) {
    return -1;
  }
  for (i = 0; i < w->priv.binding_count; i++) {
    if (strcmp(w->priv.bindings[i].name, name) == 0) {
      char *escaped = webview_json_escape(name);
      char *js;
      size_t n;
      if (escaped != NULL) {
        n = strlen(escaped) + 64;
        js = (char *)malloc(n);
        if (js != NULL) {
          snprintf(js, n, "window.webview.__unbind(%s);", escaped);
          webview_eval(w, js);
          free(js);
        }
        free(escaped);
      }
      free(w->priv.bindings[i].name);
      w->priv.bindings[i] = w->priv.bindings[w->priv.binding_count - 1];
      w->priv.binding_count--;
      return 0;
    }
  }
  return -1;
}

/* Settle the promise on the JS side. Safe from any thread. */
WEBVIEW_API int webview_return(struct webview *w, const char *seq, int status,
                               const char *result_json) {
  char *js;
  size_t n;
  int r;
  if ((w == NULL) || (seq == NULL)) {
    return -1;
  }
  if (result_json == NULL) {
    result_json = "null";
  } else if (result_json[0] == '\0') {
    result_json = "undefined";
  }
  /* JSON is JavaScript, so it goes into the script as it is, and the page
     gets just that: "12" stays text, and [12] a list */
  n = strlen(seq) + strlen(result_json) + 96;
  js = (char *)malloc(n);
  if (js == NULL) {
    return -1;
  }
  if ((size_t)snprintf(js, n,
                       "window.webview.__resolve(%s,%d,%s);", seq, status,
                       result_json) >= n) {
    free(js);
    return -1;
  }
  if (webview_on_ui_thread(w)) {
    r = webview_eval_answer(w, js);
    free(js);
  } else {
    /* another thread: hand the script to the UI thread, which frees it */
    webview_dispatch(w, &webview_eval_dispatched, js);
    r = 0;
  }
  return r;
}

/* Returns 1 when the message was one of ours and has been handled. */
static int webview_dispatch_binding(struct webview *w, const char *message) {
  const char *p;
  const char *seq_start;
  char seq[24];
  size_t seq_len;
  int name_len;
  int i;
  if ((w == NULL) || (message == NULL) ||
      (strncmp(message, "__wv:", 5) != 0)) {
    return 0;
  }
  p = message + 5;
  seq_start = p;
  while ((*p >= '0') && (*p <= '9')) {
    p++;
  }
  seq_len = (size_t)(p - seq_start);
  if ((seq_len == 0) || (seq_len >= sizeof(seq)) || (*p != ':')) {
    return 0;
  }
  memcpy(seq, seq_start, seq_len);
  seq[seq_len] = '\0';
  p++;
  name_len = 0;
  while ((*p >= '0') && (*p <= '9')) {
    name_len = name_len * 10 + (*p - '0');
    p++;
  }
  if ((name_len <= 0) || (*p != ':')) {
    return 0;
  }
  p++;
  if ((int)strlen(p) < name_len) {
    return 0;
  }
  for (i = 0; i < w->priv.binding_count; i++) {
    const char *name = w->priv.bindings[i].name;
    if (((int)strlen(name) == name_len) &&
        (strncmp(p, name, (size_t)name_len) == 0)) {
      w->priv.bindings[i].fn(w, seq, p + name_len,
                             w->priv.bindings[i].userdata);
      return 1;
    }
  }
  /* a name the page knows about but C no longer does */
  webview_return(w, seq, 1, "\"no such binding\"");
  return 1;
}

/* ------------------------------------------------------------------------
 * C -> JavaScript
 * ------------------------------------------------------------------------ */

WEBVIEW_API int webview_emit(struct webview *w, const char *name,
                             const char *json) {
  char *escapedName;
  const char *payload;
  const char *prefix;
  size_t size;
  char *js;
  int r;
  if ((w == NULL) || (name == NULL)) {
    return -1;
  }
  escapedName = webview_json_escape(name);
  if (escapedName == NULL) {
    return -1;
  }
  payload = ((json == NULL) || (json[0] == '\0')) ? "null" : json;
  prefix = webview_bus_prefix();
  /* The fixed part of the format string below is 68 characters. 64 bytes of
     slack silently truncated the tail of every single event. */
  size = strlen(prefix) + strlen(escapedName) + strlen(payload) + 128;
  js = (char *)malloc(size);
  if (js == NULL) {
    free(escapedName);
    return -1;
  }
  if ((size_t)snprintf(js, size,
                       "%sif(window.webview&&window.webview.receive)"
                       "window.webview.receive(%s,%s);",
                       prefix, escapedName, payload) >= size) {
    webview_print_log("webview_emit: script buffer too small, event dropped");
    free(js);
    free(escapedName);
    return -1;
  }
  r = webview_eval(w, js);
  free(js);
  free(escapedName);
  return r;
}

WEBVIEW_API int webview_emit_str(struct webview *w, const char *name,
                                 const char *value) {
  char *escaped = webview_json_escape(value);
  int r;
  if (escaped == NULL) {
    return -1;
  }
  r = webview_emit(w, name, escaped);
  free(escaped);
  return r;
}

struct webview_emit_msg {
  char *name;
  char *json;
};

/* runs on the UI thread, frees the script it was given */
static void webview_eval_dispatched(struct webview *w, void *arg) {
  char *js = (char *)arg;
  if (js != NULL) {
    webview_eval_answer(w, js);
    free(js);
  }
}

static void webview_emit_dispatched(struct webview *w, void *arg) {
  struct webview_emit_msg *msg = (struct webview_emit_msg *)arg;
  if (msg == NULL) {
    return;
  }
  webview_emit(w, msg->name, msg->json);
  free(msg->name);
  free(msg->json);
  free(msg);
}

WEBVIEW_API int webview_emit_async(struct webview *w, const char *name,
                                   const char *json) {
  struct webview_emit_msg *msg;
  size_t n;
  if ((w == NULL) || (name == NULL)) {
    return -1;
  }
  msg = (struct webview_emit_msg *)calloc(1, sizeof(struct webview_emit_msg));
  if (msg == NULL) {
    return -1;
  }
  n = strlen(name) + 1;
  msg->name = (char *)malloc(n);
  if (msg->name == NULL) {
    free(msg);
    return -1;
  }
  memcpy(msg->name, name, n);
  if (json != NULL) {
    n = strlen(json) + 1;
    msg->json = (char *)malloc(n);
    if (msg->json == NULL) {
      free(msg->name);
      free(msg);
      return -1;
    }
    memcpy(msg->json, json, n);
  }
  webview_dispatch(w, &webview_emit_dispatched, msg);
  return 0;
}

WEBVIEW_API int webview_inject_css(struct webview *w, const char *css) {
  int n = webview_js_encode(css, NULL, 0);
  char *esc = (char *)calloc(1, sizeof(CSS_INJECT_FUNCTION) + n + 4);
  if (esc == NULL) {
    return -1;
  }
  char *js = (char *)calloc(1, n);
  webview_js_encode(css, js, n);
  snprintf(esc, sizeof(CSS_INJECT_FUNCTION) + n + 4, "%s(\"%s\")",
           CSS_INJECT_FUNCTION, js);
  int r = webview_eval(w, esc);
  free(js);
  free(esc);
  return r;
}

WEBVIEW_API int webview_run(const char *title, const char *url, int width,
                        int height, int resizable) {
  struct webview webview;
  memset(&webview, 0, sizeof(webview));
  webview.title = title;
  webview.url = url;
  webview.width = width;
  webview.height = height;
  webview.resizable = resizable;
  int r = webview_init(&webview);
  if (r != 0) {
    return r;
  }
  while (webview_loop(&webview, 1) == 0) {
  }
  webview_exit(&webview);
  return 0;
}
