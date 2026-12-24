/* ---------------------------------------------------------------------------
 * wv_api.inl - running scripts in the page, on Windows
 *
 * webview_eval, webview_eval_result, webview_set_html and webview_dispatch,
 * for WebView2 and for IE. The calls built on them (webview_bind,
 * webview_emit) are the same everywhere and live in wv_common.inl.
 *
 * A script that is given while a page is still on its way waits for it, in
 * w->priv.scripts. wv_edge.inl says when a page is there; on IE it is there
 * once webview_set_html() has written it (wv_mshtml.inl).
 *
 * Included by webview.h. Not meant to be compiled on its own.
 * -------------------------------------------------------------------------*/

static int webview_eval_now(struct webview *w, const char *js);

/* a script that waits for its page */
struct webview_script {
  char *js;
  WebView2EvalCallbackFn cb; /* who wants to know the result, or NULL */
  void *userdata;
  struct webview_script *next;
};

static int webview_page_is_coming(struct webview *w) {
  if (webview_webview2_enabled) {
    return (w->priv.webview2 != NULL) &&
           (w->priv.webview2->page != WEBVIEW2_PAGE_THERE);
  }
  return w->priv.ie_html != NULL;
}

static int webview_script_waits(struct webview *w, const char *js,
                                WebView2EvalCallbackFn cb, void *userdata) {
  struct webview_script **end = &w->priv.scripts;
  struct webview_script *one =
      (struct webview_script *)calloc(1, sizeof(*one));
  if (one == NULL) {
    return -1;
  }
  one->js = webview_strdup(js);
  if (one->js == NULL) {
    free(one);
    return -1;
  }
  one->cb = cb;
  one->userdata = userdata;
  while (*end != NULL) {
    end = &(*end)->next;
  }
  *end = one;
  return 0;
}

/* The page is there: what waited for it runs, in the order it was given. With
   `run` 0 nothing runs, and whoever wanted a result hears that there is none:
   the window is closing. */
static void webview_let_scripts_go(struct webview *w, int run) {
  struct webview_script *list = w->priv.scripts;
  w->priv.scripts = NULL;
  while (list != NULL) {
    struct webview_script *one = list;
    list = one->next;
    if (run && (one->cb == NULL)) {
      webview_eval_now(w, one->js);
    } else if (one->cb != NULL) {
      if (!run || !webview_webview2_enabled ||
          (WebView2EvalResult(w->priv.webview2, one->js, one->cb,
                              one->userdata) != 0)) {
        one->cb(one->userdata, 1, "null");
      }
    }
    free(one->js);
    free(one);
  }
}

static void webview_page_is_there(struct webview *w) {
  if (w != NULL) {
    webview_let_scripts_go(w, 1);
  }
}

WEBVIEW_API int webview_eval(struct webview *w, const char *js) {
  if ((w == NULL) || (js == NULL)) {
    return -1;
  }
  return webview_page_is_coming(w) ? webview_script_waits(w, js, NULL, NULL)
                                   : webview_eval_now(w, js);
}

/* What webview_return() says. It is for the page that asked, the one that is
   open now, so it does not wait for the next one. While that page is still
   being read, events may be waiting for it that were sent before the answer:
   then it goes behind them. */
static int webview_eval_answer(struct webview *w, const char *js) {
  int wait = webview_webview2_enabled && (w->priv.webview2 != NULL) &&
             (w->priv.webview2->page == WEBVIEW2_PAGE_BEGUN) &&
             (w->priv.scripts != NULL);
  return wait ? webview_script_waits(w, js, NULL, NULL)
              : webview_eval_now(w, js);
}

/* In the page that is open this moment, whichever that is. */
static int webview_eval_now(struct webview *w, const char *js) {
  if (webview_webview2_enabled) {
    if (w->priv.webview2 == NULL) {
      webview_print_log("webview_eval() called before the window exists");
      return -1;
    }
    return WebView2Eval(w->priv.webview2, js);
  }
  IWebBrowser2 *webBrowser2 = NULL;
  IHTMLDocument2 *htmlDoc2 = NULL;
  IDispatch *docDispatch = NULL;
  IDispatch *scriptDispatch = NULL;
  wchar_t *evalStr = L"eval";
  wchar_t *buf;
  DISPID dispid;
  DISPPARAMS params;
  VARIANT arg;
  VARIANT result;
  EXCEPINFO excepInfo;
  UINT nArgErr = (UINT)-1;
  static const char *prologue = "(function(){";
  static const char *epilogue = ";})();";
  char *eval = NULL;
  size_t n;
  int r = -1;
  if ((w->priv.browser == NULL) || (*w->priv.browser == NULL)) {
    /* no window yet (called before webview_init) - nothing to run it in */
    webview_print_log("webview_eval() called before the window exists");
    return -1;
  }
  /* Everything taken here is let go on the way out. It used to stay: the
     script text, and a reference to the control, the document and its
     script engine - on every call, so every webview_return() and emit. */
  if ((*w->priv.browser)
          ->lpVtbl->QueryInterface((*w->priv.browser),
                                   iid_unref(&webview_IID_IWebBrowser2),
                                   (void **)&webBrowser2) != S_OK) {
    goto done;
  }
  if ((webBrowser2->lpVtbl->get_Document(webBrowser2, &docDispatch) != S_OK) ||
      (docDispatch == NULL)) {
    goto done;
  }
  if (docDispatch->lpVtbl->QueryInterface(
          docDispatch, iid_unref(&webview_IID_IHTMLDocument2),
          (void **)&htmlDoc2) != S_OK) {
    goto done;
  }
  if ((htmlDoc2->lpVtbl->get_Script(htmlDoc2, &scriptDispatch) != S_OK) ||
      (scriptDispatch == NULL)) {
    goto done;
  }
  if (scriptDispatch->lpVtbl->GetIDsOfNames(
          scriptDispatch, iid_unref(&webview_IID_NULL), &evalStr, 1,
          LOCALE_SYSTEM_DEFAULT, &dispid) != S_OK) {
    goto done;
  }
  n = strlen(prologue) + strlen(epilogue) + strlen(js) + 1;
  eval = (char *)malloc(n);
  if (eval == NULL) {
    goto done;
  }
  snprintf(eval, n, "%s%s%s", prologue, js, epilogue);
  {
    /* modern code for an old engine: translated, with its runtime */
    char *legacy = webview_legacy_script(eval, strlen(eval), "webview_eval");
    if (legacy != NULL) {
      webview_mshtml_ensure_runtime(scriptDispatch);
      free(eval);
      eval = legacy;
    }
  }
  buf = webview_to_utf16(eval);
  if (buf == NULL) {
    goto done;
  }
  params.cArgs = 1;
  params.cNamedArgs = 0;
  params.rgvarg = &arg;
  params.rgdispidNamedArgs = NULL;
  arg.vt = VT_BSTR;
  arg.bstrVal = SysAllocString(buf);
  GlobalFree(buf);
  if (arg.bstrVal == NULL) {
    goto done;
  }
  VariantInit(&result);
  memset(&excepInfo, 0, sizeof(excepInfo));
  if (scriptDispatch->lpVtbl->Invoke(
          scriptDispatch, dispid, iid_unref(&webview_IID_NULL), 0,
          DISPATCH_METHOD, &params, &result, &excepInfo, &nArgErr) == S_OK) {
    r = 0;
  }
  SysFreeString(arg.bstrVal);
  VariantClear(&result);
  if (excepInfo.bstrSource != NULL) {
    SysFreeString(excepInfo.bstrSource);
  }
  if (excepInfo.bstrDescription != NULL) {
    SysFreeString(excepInfo.bstrDescription);
  }
  if (excepInfo.bstrHelpFile != NULL) {
    SysFreeString(excepInfo.bstrHelpFile);
  }
done:
  free(eval);
  if (scriptDispatch != NULL) {
    scriptDispatch->lpVtbl->Release(scriptDispatch);
  }
  if (htmlDoc2 != NULL) {
    htmlDoc2->lpVtbl->Release(htmlDoc2);
  }
  if (docDispatch != NULL) {
    docDispatch->lpVtbl->Release(docDispatch);
  }
  if (webBrowser2 != NULL) {
    webBrowser2->lpVtbl->Release(webBrowser2);
  }
  return r;
}

/* Show a string of HTML instead of navigating to a URL. Call it after
   webview_init(); straight after is fine on both backends. On WebView2 this
   is ICoreWebView2::NavigateToString. On the MSHTML fallback the html is
   written, exactly as given, into about:blank once that has loaded, with
   the window.webview bus and the bound functions in front of its first
   script - so it starts the way it would on WebView2 (wv_mshtml.inl). */
WEBVIEW_API int webview_set_html(struct webview *w, const char *html) {
  if ((w == NULL) || (html == NULL)) {
    return -1;
  }
  if (webview_webview2_enabled) {
    /* Safe to call straight after webview_init(): if the webview has not
       been created yet the html is remembered and used as the first
       navigation. */
    return WebView2SetHtml(w->priv.webview2, html);
  }
  return webview_mshtml_show_html(w, html);
}

WEBVIEW_API void webview_dispatch(struct webview *w, webview_dispatch_fn fn,
                                  void *arg) {
  PostMessageW(w->priv.hwnd, WM_WEBVIEW_DISPATCH, (WPARAM)fn, (LPARAM)arg);
}

static int webview_on_ui_thread(struct webview *w) {
  return GetCurrentThreadId() == GetWindowThreadProcessId(w->priv.hwnd, NULL);
}

/* WebView2 installs the bus with AddScriptToExecuteOnDocumentCreated; the
   IE control has no such hook, so an event carries it along (running it
   twice does nothing). */
static const char *webview_bus_prefix(void) {
  return webview_webview2_enabled ? "" : WEBVIEW_JS_BOOTSTRAP;
}

/* window.webview.__bind("name") - creates window.name (dots make namespaces) */
static void webview_install_one_binding(struct webview *w, const char *name) {
  char *escaped;
  char *js;
  size_t n;
  if (w->priv.hwnd == NULL) {
    return; /* before webview_init(): it goes in with the first page */
  }
  escaped = webview_json_escape(name);
  if (escaped == NULL) {
    return;
  }
  n = strlen(escaped) + 64;
  js = (char *)malloc(n);
  if (js != NULL) {
    snprintf(js, n, "window.webview.__bind(%s);", escaped);
    /* for the page that is open right now... (the IE control has no
       init-script hook, so there the bus has to come along, like emit does) */
    if (!webview_webview2_enabled) {
      char *withbus = (char *)malloc(n + sizeof(WEBVIEW_JS_BOOTSTRAP) + 8);
      if (withbus != NULL) {
        sprintf(withbus, "%s%s", WEBVIEW_JS_BOOTSTRAP, js);
        webview_eval_now(w, withbus);
        free(withbus);
      }
    } else if (w->priv.webview2 != NULL) {
      webview_eval_now(w, js);
    }
    /* ...and for every page loaded afterwards */
    if (webview_webview2_enabled && (w->priv.webview2 != NULL)) {
      char *init = (char *)malloc(n + sizeof(WEBVIEW_JS_BOOTSTRAP) + 8);
      if (init != NULL) {
        sprintf(init, "%s%s", WEBVIEW_JS_BOOTSTRAP, js);
        WebView2AddInitScript(w->priv.webview2, init);
        free(init);
      }
    }
    free(js);
  }
  free(escaped);
}

WEBVIEW_API void webview_install_bindings(struct webview *w) {
  int i;
  if (w == NULL) {
    return;
  }
  if (!webview_webview2_enabled) {
    /* IE: the bus and every binding in one script, so one eval - not a
       bus and an eval per binding, each time a page says __wvready */
    char *js;
    if (w->priv.binding_count == 0) {
      return;
    }
    js = webview_mshtml_bindings_js(w);
    if (js != NULL) {
      webview_eval_now(w, js);
      free(js);
    }
    return;
  }
  for (i = 0; i < w->priv.binding_count; i++) {
    webview_install_one_binding(w, w->priv.bindings[i].name);
  }
}

struct webview_eval_result_ctx {
  struct webview *w;
  webview_eval_cb_t cb;
  void *userdata;
};

static void webview_eval_result_trampoline(void *userdata, int failed,
                                           const char *json) {
  struct webview_eval_result_ctx *ctx =
      (struct webview_eval_result_ctx *)userdata;
  if (ctx == NULL) {
    return;
  }
  if (ctx->cb != NULL) {
    ctx->cb(ctx->w, failed ? "null" : json, ctx->userdata);
  }
  free(ctx);
}

WEBVIEW_API int webview_eval_result(struct webview *w, const char *js,
                                    webview_eval_cb_t cb, void *userdata) {
  struct webview_eval_result_ctx *ctx;
  int r;
  if ((w == NULL) || (js == NULL)) {
    return -1;
  }
  if (!webview_webview2_enabled || (w->priv.webview2 == NULL)) {
    /* MSHTML/IE fallback: no result plumbing, use window.external.invoke
       from the page instead. */
    webview_print_log("webview_eval_result() requires WebView2");
    return -1;
  }
  ctx = (struct webview_eval_result_ctx *)malloc(
      sizeof(struct webview_eval_result_ctx));
  if (ctx == NULL) {
    return -1;
  }
  ctx->w = w;
  ctx->cb = cb;
  ctx->userdata = userdata;
  r = webview_page_is_coming(w)
          ? webview_script_waits(w, js, &webview_eval_result_trampoline, ctx)
          : WebView2EvalResult(w->priv.webview2, js,
                               &webview_eval_result_trampoline, ctx);
  if (r != 0) {
    free(ctx);
  }
  return r;
}
