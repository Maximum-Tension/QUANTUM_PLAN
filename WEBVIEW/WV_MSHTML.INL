/* ---------------------------------------------------------------------------
 * wv_mshtml.inl - the old MSHTML / Internet Explorer backend
 *
 * Used when no WebView2 runtime is there (always below Windows 7), or when
 * the backend policy asks for it.
 * This is plain OLE embedding: a client site, an in-place site, a frame, a
 * document host UI handler and a security manager, all hand written vtables.
 *
 * Included by webview.h. Not meant to be compiled on its own.
 * -------------------------------------------------------------------------*/

typedef struct {
  IOleInPlaceFrame frame;
  HWND window;
} _IOleInPlaceFrameEx;

typedef struct {
  IOleInPlaceSite inplace;
  _IOleInPlaceFrameEx frame;
} _IOleInPlaceSiteEx;

typedef struct {
  IDocHostUIHandler ui;
} _IDocHostUIHandlerEx;

typedef struct {
  IInternetSecurityManager mgr;
} _IInternetSecurityManagerEx;

typedef struct {
  IServiceProvider provider;
  _IInternetSecurityManagerEx mgr;
} _IServiceProviderEx;

typedef struct {
  IOleClientSite client;
  _IOleInPlaceSiteEx inplace;
  _IDocHostUIHandlerEx ui;
  IDispatch external;
  _IServiceProviderEx provider;
  IDispatch events;    /* DWebBrowserEvents2, for DocumentComplete       */
  DWORD events_cookie; /* 0 while the sink is not hooked up              */
} _IOleClientSiteEx;

static HRESULT STDMETHODCALLTYPE WV_JS_QueryInterface(IDispatch FAR *This,
                                                   REFIID riid,
                                                   LPVOID FAR *ppvObj) {
  if (iid_eq(riid, &webview_IID_IDispatch)) {
    *ppvObj = This;
    return S_OK;
  }
  *ppvObj = 0;
  return E_NOINTERFACE;
}
static ULONG STDMETHODCALLTYPE WV_JS_AddRef(IDispatch FAR *This) { return 1; }
static ULONG STDMETHODCALLTYPE WV_JS_Release(IDispatch FAR *This) { return 1; }
static HRESULT STDMETHODCALLTYPE WV_JS_GetTypeInfoCount(IDispatch FAR *This,
                                                     UINT *pctinfo) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE WV_JS_GetTypeInfo(IDispatch FAR *This,
                                                UINT iTInfo, LCID lcid,
                                                ITypeInfo **ppTInfo) {
  return S_OK;
}
#define WEBVIEW_JS_INVOKE_ID 0x1000
#define WEBVIEW_JS_DOWNLEVEL_ID 0x1001 /* the devtools console translates */
#define WEBVIEW_JS_LOG_ID 0x1002       /* page errors to the app's log */
static HRESULT STDMETHODCALLTYPE WV_JS_GetIDsOfNames(IDispatch FAR *This,
                                                  REFIID riid,
                                                  LPOLESTR *rgszNames,
                                                  UINT cNames, LCID lcid,
                                                  DISPID *rgDispId) {
  if (cNames != 1) {
    return S_FALSE;
  }
  if (wcscmp(rgszNames[0], L"invoke") == 0) {
    rgDispId[0] = WEBVIEW_JS_INVOKE_ID;
    return S_OK;
  }
  if (wcscmp(rgszNames[0], L"downlevel") == 0) {
    rgDispId[0] = WEBVIEW_JS_DOWNLEVEL_ID;
    return S_OK;
  }
  if (wcscmp(rgszNames[0], L"log") == 0) {
    rgDispId[0] = WEBVIEW_JS_LOG_ID;
    return S_OK;
  }
  return S_FALSE;
}

static HRESULT STDMETHODCALLTYPE
WV_JS_Invoke(IDispatch FAR *This, DISPID dispIdMember, REFIID riid, LCID lcid,
          WORD wFlags, DISPPARAMS *pDispParams, VARIANT *pVarResult,
          EXCEPINFO *pExcepInfo, UINT *puArgErr) {
  size_t offset = (size_t) & ((_IOleClientSiteEx *)NULL)->external;
  _IOleClientSiteEx *ex = (_IOleClientSiteEx *)((char *)(This)-offset);
  struct webview *w = (struct webview *)GetWindowLongPtr(
      ex->inplace.frame.window, GWLP_USERDATA);
  if (pDispParams->cArgs == 1 && pDispParams->rgvarg[0].vt == VT_BSTR) {
    BSTR bstr = pDispParams->rgvarg[0].bstrVal;
    char *s = webview_from_utf16(bstr);
    if (s != NULL) {
      if (dispIdMember == WEBVIEW_JS_INVOKE_ID) {
        if (strcmp(s, "__wvready") == 0) {
          /* IE has no init-script hook: a page that wants its bound functions
             calls window.external.invoke("__wvready") once it has loaded, and
             gets them (with the window.webview bus) right here. */
          webview_install_bindings(w);
          webview_apply_page_options(w);
        } else if (webview_dispatch_binding(w, s)) {
          /* handled as a bound function call */
        } else if (w->external_invoke_cb != NULL) {
          w->external_invoke_cb(w, s);
        }
      } else if (dispIdMember == WEBVIEW_JS_DOWNLEVEL_ID) {
        /* window.external.downlevel(code): "1" and the ES3 code, or "0"
           and why it could not be translated */
        char err[256];
        char *out = webview_downlevel(s, strlen(s), err, sizeof(err));
        if (pVarResult != NULL) {
          const char *text = (out != NULL) ? out : err;
          size_t n = strlen(text) + 2;
          char *r = (char *)malloc(n);
          WCHAR *wr = NULL;
          if (r != NULL) {
            snprintf(r, n, "%c%s", (out != NULL) ? '1' : '0', text);
            wr = webview_to_utf16(r);
            free(r);
          }
          VariantInit(pVarResult);
          if (wr != NULL) {
            pVarResult->vt = VT_BSTR;
            pVarResult->bstrVal = SysAllocString(wr);
            GlobalFree(wr);
          }
        }
        free(out);
      } else if (dispIdMember == WEBVIEW_JS_LOG_ID) {
        webview_print_log(s);
      } else {
        GlobalFree(s);
        return S_FALSE;
      }
      GlobalFree(s);
    }
  }
  return S_OK;
}

static IDispatchVtbl ExternalDispatchTable = {
    WV_JS_QueryInterface, WV_JS_AddRef,        WV_JS_Release, WV_JS_GetTypeInfoCount,
    WV_JS_GetTypeInfo,    WV_JS_GetIDsOfNames, WV_JS_Invoke};

/* ------------------------------------------------------------------------
 * DWebBrowserEvents2, for one event: DocumentComplete, the moment a loaded
 * document is really there. webview_set_html() waits for it before writing
 * its html into about:blank (see "Showing a page" below).
 * ---------------------------------------------------------------------- */
#ifndef DISPID_DOCUMENTCOMPLETE
#define DISPID_DOCUMENTCOMPLETE 259
#endif

/* {34A715A0-6587-11D0-924A-0020AFC7AC4D} */
static const IID webview_diid_browser_events2 = {
    0x34A715A0, 0x6587, 0x11D0, {0x92, 0x4A, 0x00, 0x20, 0xAF, 0xC7, 0xAC, 0x4D}};
/* {B196B284-BAB4-101A-B69C-00AA00341D07} */
static const IID webview_iid_cp_container = {
    0xB196B284, 0xBAB4, 0x101A, {0xB6, 0x9C, 0x00, 0xAA, 0x00, 0x34, 0x1D, 0x07}};

static HRESULT STDMETHODCALLTYPE WV_EV_QueryInterface(IDispatch FAR *This,
                                                      REFIID riid,
                                                      LPVOID FAR *ppvObj) {
  if (iid_eq(riid, &webview_IID_IUnknown) ||
      iid_eq(riid, &webview_IID_IDispatch) ||
      iid_eq(riid, &webview_diid_browser_events2)) {
    *ppvObj = This;
    return S_OK;
  }
  *ppvObj = 0;
  return E_NOINTERFACE;
}
static ULONG STDMETHODCALLTYPE WV_EV_AddRef(IDispatch FAR *This) { return 1; }
static ULONG STDMETHODCALLTYPE WV_EV_Release(IDispatch FAR *This) { return 1; }
static HRESULT STDMETHODCALLTYPE WV_EV_GetTypeInfoCount(IDispatch FAR *This,
                                                        UINT *pctinfo) {
  *pctinfo = 0;
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE WV_EV_GetTypeInfo(IDispatch FAR *This,
                                                   UINT iTInfo, LCID lcid,
                                                   ITypeInfo **ppTInfo) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE WV_EV_GetIDsOfNames(IDispatch FAR *This,
                                                     REFIID riid,
                                                     LPOLESTR *rgszNames,
                                                     UINT cNames, LCID lcid,
                                                     DISPID *rgDispId) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE
WV_EV_Invoke(IDispatch FAR *This, DISPID dispIdMember, REFIID riid, LCID lcid,
             WORD wFlags, DISPPARAMS *pDispParams, VARIANT *pVarResult,
             EXCEPINFO *pExcepInfo, UINT *puArgErr) {
  size_t offset = (size_t) & ((_IOleClientSiteEx *)NULL)->events;
  _IOleClientSiteEx *ex = (_IOleClientSiteEx *)((char *)(This)-offset);
  struct webview *w = (struct webview *)GetWindowLongPtr(
      ex->inplace.frame.window, GWLP_USERDATA);
  if ((dispIdMember == DISPID_DOCUMENTCOMPLETE) && (w != NULL) &&
      (w->priv.ie_html != NULL)) {
    /* html is waiting for this document: check it on the next tick, out
       of the control's own event */
    w->priv.ie_html_seen = 1;
    SetTimer(w->priv.hwnd, WEBVIEW_IE_WRITE_TIMER, 1, NULL);
  }
  return S_OK;
}

static IDispatchVtbl WebBrowserEventsTable = {
    WV_EV_QueryInterface, WV_EV_AddRef,        WV_EV_Release, WV_EV_GetTypeInfoCount,
    WV_EV_GetTypeInfo,    WV_EV_GetIDsOfNames, WV_EV_Invoke};

static ULONG STDMETHODCALLTYPE Site_AddRef(IOleClientSite FAR *This) {
  return 1;
}
static ULONG STDMETHODCALLTYPE Site_Release(IOleClientSite FAR *This) {
  return 1;
}
static HRESULT STDMETHODCALLTYPE Site_SaveObject(IOleClientSite FAR *This) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE Site_GetMoniker(IOleClientSite FAR *This,
                                                 DWORD dwAssign,
                                                 DWORD dwWhichMoniker,
                                                 IMoniker **ppmk) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE
Site_GetContainer(IOleClientSite FAR *This, LPOLECONTAINER FAR *ppContainer) {
  *ppContainer = 0;
  return E_NOINTERFACE;
}
static HRESULT STDMETHODCALLTYPE Site_ShowObject(IOleClientSite FAR *This) {
  return NOERROR;
}
static HRESULT STDMETHODCALLTYPE Site_OnShowWindow(IOleClientSite FAR *This,
                                                   BOOL fShow) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE
Site_RequestNewObjectLayout(IOleClientSite FAR *This) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE Site_QueryInterface(IOleClientSite FAR *This,
                                                     REFIID riid,
                                                     void **ppvObject) {
  if (iid_eq(riid, &webview_IID_IUnknown) ||
      iid_eq(riid, &webview_IID_IOleClientSite)) {
    *ppvObject = &((_IOleClientSiteEx *)This)->client;
  } else if (iid_eq(riid, &webview_IID_IOleInPlaceSite)) {
    *ppvObject = &((_IOleClientSiteEx *)This)->inplace;
  } else if (iid_eq(riid, &webview_IID_IDocHostUIHandler)) {
    *ppvObject = &((_IOleClientSiteEx *)This)->ui;
  } else if (iid_eq(riid, &webview_IID_IServiceProvider)) {
    *ppvObject = &((_IOleClientSiteEx *)This)->provider;
  } else {
    *ppvObject = 0;
    return (E_NOINTERFACE);
  }
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE InPlace_QueryInterface(
    IOleInPlaceSite FAR *This, REFIID riid, LPVOID FAR *ppvObj) {
  return (Site_QueryInterface(
      (IOleClientSite *)((char *)This - sizeof(IOleClientSite)), riid, ppvObj));
}
static ULONG STDMETHODCALLTYPE InPlace_AddRef(IOleInPlaceSite FAR *This) {
  return 1;
}
static ULONG STDMETHODCALLTYPE InPlace_Release(IOleInPlaceSite FAR *This) {
  return 1;
}
static HRESULT STDMETHODCALLTYPE InPlace_GetWindow(IOleInPlaceSite FAR *This,
                                                   HWND FAR *lphwnd) {
  *lphwnd = ((_IOleInPlaceSiteEx FAR *)This)->frame.window;
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
InPlace_ContextSensitiveHelp(IOleInPlaceSite FAR *This, BOOL fEnterMode) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE
InPlace_CanInPlaceActivate(IOleInPlaceSite FAR *This) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
InPlace_OnInPlaceActivate(IOleInPlaceSite FAR *This) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
InPlace_OnUIActivate(IOleInPlaceSite FAR *This) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE InPlace_GetWindowContext(
    IOleInPlaceSite FAR *This, LPOLEINPLACEFRAME FAR *lplpFrame,
    LPOLEINPLACEUIWINDOW FAR *lplpDoc, LPRECT lprcPosRect, LPRECT lprcClipRect,
    LPOLEINPLACEFRAMEINFO lpFrameInfo) {
  *lplpFrame = (LPOLEINPLACEFRAME) & ((_IOleInPlaceSiteEx *)This)->frame;
  *lplpDoc = 0;
  lpFrameInfo->fMDIApp = FALSE;
  lpFrameInfo->hwndFrame = ((_IOleInPlaceFrameEx *)*lplpFrame)->window;
  lpFrameInfo->haccel = 0;
  lpFrameInfo->cAccelEntries = 0;
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE InPlace_Scroll(IOleInPlaceSite FAR *This,
                                                SIZE scrollExtent) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE
InPlace_OnUIDeactivate(IOleInPlaceSite FAR *This, BOOL fUndoable) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
InPlace_OnInPlaceDeactivate(IOleInPlaceSite FAR *This) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
InPlace_DiscardUndoState(IOleInPlaceSite FAR *This) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE
InPlace_DeactivateAndUndo(IOleInPlaceSite FAR *This) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE
InPlace_OnPosRectChange(IOleInPlaceSite FAR *This, LPCRECT lprcPosRect) {
  IOleObject *browserObject;
  IOleInPlaceObject *inplace;
  browserObject = *((IOleObject **)((char *)This - sizeof(IOleObject *) -
                                    sizeof(IOleClientSite)));
  if (!browserObject->lpVtbl->QueryInterface(
          browserObject, iid_unref(&webview_IID_IOleInPlaceObject),
          (void **)&inplace)) {
    inplace->lpVtbl->SetObjectRects(inplace, lprcPosRect, lprcPosRect);
    inplace->lpVtbl->Release(inplace);
  }
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE Frame_QueryInterface(
    IOleInPlaceFrame FAR *This, REFIID riid, LPVOID FAR *ppvObj) {
  return E_NOTIMPL;
}
static ULONG STDMETHODCALLTYPE Frame_AddRef(IOleInPlaceFrame FAR *This) {
  return 1;
}
static ULONG STDMETHODCALLTYPE Frame_Release(IOleInPlaceFrame FAR *This) {
  return 1;
}
static HRESULT STDMETHODCALLTYPE Frame_GetWindow(IOleInPlaceFrame FAR *This,
                                                 HWND FAR *lphwnd) {
  *lphwnd = ((_IOleInPlaceFrameEx *)This)->window;
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
Frame_ContextSensitiveHelp(IOleInPlaceFrame FAR *This, BOOL fEnterMode) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE Frame_GetBorder(IOleInPlaceFrame FAR *This,
                                                 LPRECT lprectBorder) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE Frame_RequestBorderSpace(
    IOleInPlaceFrame FAR *This, LPCBORDERWIDTHS pborderwidths) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE Frame_SetBorderSpace(
    IOleInPlaceFrame FAR *This, LPCBORDERWIDTHS pborderwidths) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE Frame_SetActiveObject(
    IOleInPlaceFrame FAR *This, IOleInPlaceActiveObject *pActiveObject,
    LPCOLESTR pszObjName) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
Frame_InsertMenus(IOleInPlaceFrame FAR *This, HMENU hmenuShared,
                  LPOLEMENUGROUPWIDTHS lpMenuWidths) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE Frame_SetMenu(IOleInPlaceFrame FAR *This,
                                               HMENU hmenuShared,
                                               HOLEMENU holemenu,
                                               HWND hwndActiveObject) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE Frame_RemoveMenus(IOleInPlaceFrame FAR *This,
                                                   HMENU hmenuShared) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE Frame_SetStatusText(IOleInPlaceFrame FAR *This,
                                                     LPCOLESTR pszStatusText) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
Frame_EnableModeless(IOleInPlaceFrame FAR *This, BOOL fEnable) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
Frame_TranslateAccelerator(IOleInPlaceFrame FAR *This, LPMSG lpmsg, WORD wID) {
  return E_NOTIMPL;
}
static HRESULT STDMETHODCALLTYPE UI_QueryInterface(IDocHostUIHandler FAR *This,
                                                   REFIID riid,
                                                   LPVOID FAR *ppvObj) {
  return (Site_QueryInterface((IOleClientSite *)((char *)This -
                                                 sizeof(IOleClientSite) -
                                                 sizeof(_IOleInPlaceSiteEx)),
                              riid, ppvObj));
}
static ULONG STDMETHODCALLTYPE UI_AddRef(IDocHostUIHandler FAR *This) {
  return 1;
}
static ULONG STDMETHODCALLTYPE UI_Release(IDocHostUIHandler FAR *This) {
  return 1;
}
static HRESULT STDMETHODCALLTYPE UI_ShowContextMenu(
    IDocHostUIHandler FAR *This, DWORD dwID, POINT __RPC_FAR *ppt,
    IUnknown __RPC_FAR *pcmdtReserved, IDispatch __RPC_FAR *pdispReserved) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
UI_GetHostInfo(IDocHostUIHandler FAR *This, DOCHOSTUIINFO __RPC_FAR *pInfo) {
  pInfo->cbSize = sizeof(DOCHOSTUIINFO);
  pInfo->dwFlags = DOCHOSTUIFLAG_NO3DBORDER;
  pInfo->dwDoubleClick = DOCHOSTUIDBLCLK_DEFAULT;
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE UI_ShowUI(
    IDocHostUIHandler FAR *This, DWORD dwID,
    IOleInPlaceActiveObject __RPC_FAR *pActiveObject,
    IOleCommandTarget __RPC_FAR *pCommandTarget,
    IOleInPlaceFrame __RPC_FAR *pFrame, IOleInPlaceUIWindow __RPC_FAR *pDoc) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE UI_HideUI(IDocHostUIHandler FAR *This) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE UI_UpdateUI(IDocHostUIHandler FAR *This) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE UI_EnableModeless(IDocHostUIHandler FAR *This,
                                                   BOOL fEnable) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
UI_OnDocWindowActivate(IDocHostUIHandler FAR *This, BOOL fActivate) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
UI_OnFrameWindowActivate(IDocHostUIHandler FAR *This, BOOL fActivate) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
UI_ResizeBorder(IDocHostUIHandler FAR *This, LPCRECT prcBorder,
                IOleInPlaceUIWindow __RPC_FAR *pUIWindow, BOOL fRameWindow) {
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE
UI_TranslateAccelerator(IDocHostUIHandler FAR *This, LPMSG lpMsg,
                        const GUID __RPC_FAR *pguidCmdGroup, DWORD nCmdID) {
  return S_FALSE;
}
static HRESULT STDMETHODCALLTYPE UI_GetOptionKeyPath(
    IDocHostUIHandler FAR *This, LPOLESTR __RPC_FAR *pchKey, DWORD dw) {
  return S_FALSE;
}
static HRESULT STDMETHODCALLTYPE UI_GetDropTarget(
    IDocHostUIHandler FAR *This, IDropTarget __RPC_FAR *pDropTarget,
    IDropTarget __RPC_FAR *__RPC_FAR *ppDropTarget) {
  return S_FALSE;
}
static HRESULT STDMETHODCALLTYPE UI_GetExternal(
    IDocHostUIHandler FAR *This, IDispatch __RPC_FAR *__RPC_FAR *ppDispatch) {
  *ppDispatch = (IDispatch *)(This + 1);
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE UI_TranslateUrl(
    IDocHostUIHandler FAR *This, DWORD dwTranslate, OLECHAR __RPC_FAR *pchURLIn,
    OLECHAR __RPC_FAR *__RPC_FAR *ppchURLOut) {
  *ppchURLOut = 0;
  return S_FALSE;
}
static HRESULT STDMETHODCALLTYPE
UI_FilterDataObject(IDocHostUIHandler FAR *This, IDataObject __RPC_FAR *pDO,
                    IDataObject __RPC_FAR *__RPC_FAR *ppDORet) {
  *ppDORet = 0;
  return S_FALSE;
}

static const char *classname = "WebView";
static const SAFEARRAYBOUND ArrayBound = {1, 0};

static IOleClientSiteVtbl MyIOleClientSiteTable = {
    Site_QueryInterface, Site_AddRef,       Site_Release,
    Site_SaveObject,     Site_GetMoniker,   Site_GetContainer,
    Site_ShowObject,     Site_OnShowWindow, Site_RequestNewObjectLayout};
static IOleInPlaceSiteVtbl MyIOleInPlaceSiteTable = {
    InPlace_QueryInterface,
    InPlace_AddRef,
    InPlace_Release,
    InPlace_GetWindow,
    InPlace_ContextSensitiveHelp,
    InPlace_CanInPlaceActivate,
    InPlace_OnInPlaceActivate,
    InPlace_OnUIActivate,
    InPlace_GetWindowContext,
    InPlace_Scroll,
    InPlace_OnUIDeactivate,
    InPlace_OnInPlaceDeactivate,
    InPlace_DiscardUndoState,
    InPlace_DeactivateAndUndo,
    InPlace_OnPosRectChange};

static IOleInPlaceFrameVtbl MyIOleInPlaceFrameTable = {
    Frame_QueryInterface,
    Frame_AddRef,
    Frame_Release,
    Frame_GetWindow,
    Frame_ContextSensitiveHelp,
    Frame_GetBorder,
    Frame_RequestBorderSpace,
    Frame_SetBorderSpace,
    Frame_SetActiveObject,
    Frame_InsertMenus,
    Frame_SetMenu,
    Frame_RemoveMenus,
    Frame_SetStatusText,
    Frame_EnableModeless,
    Frame_TranslateAccelerator};

static IDocHostUIHandlerVtbl MyIDocHostUIHandlerTable = {
    UI_QueryInterface,
    UI_AddRef,
    UI_Release,
    UI_ShowContextMenu,
    UI_GetHostInfo,
    UI_ShowUI,
    UI_HideUI,
    UI_UpdateUI,
    UI_EnableModeless,
    UI_OnDocWindowActivate,
    UI_OnFrameWindowActivate,
    UI_ResizeBorder,
    UI_TranslateAccelerator,
    UI_GetOptionKeyPath,
    UI_GetDropTarget,
    UI_GetExternal,
    UI_TranslateUrl,
    UI_FilterDataObject};



static HRESULT STDMETHODCALLTYPE IS_QueryInterface(IInternetSecurityManager FAR *This, REFIID riid, void **ppvObject) {
  return E_NOTIMPL;
}
static ULONG STDMETHODCALLTYPE IS_AddRef(IInternetSecurityManager FAR *This) { return 1; }
static ULONG STDMETHODCALLTYPE IS_Release(IInternetSecurityManager FAR *This) { return 1; }
static HRESULT STDMETHODCALLTYPE IS_SetSecuritySite(IInternetSecurityManager FAR *This, IInternetSecurityMgrSite *pSited) {
  return INET_E_DEFAULT_ACTION;
}
static HRESULT STDMETHODCALLTYPE IS_GetSecuritySite(IInternetSecurityManager FAR *This, IInternetSecurityMgrSite **ppSite) {
  return INET_E_DEFAULT_ACTION;
}
static HRESULT STDMETHODCALLTYPE IS_MapUrlToZone(IInternetSecurityManager FAR *This, LPCWSTR pwszUrl, DWORD *pdwZone, DWORD dwFlags) {
  *pdwZone = URLZONE_LOCAL_MACHINE;
  return S_OK;
}
static HRESULT STDMETHODCALLTYPE IS_GetSecurityId(IInternetSecurityManager FAR *This, LPCWSTR pwszUrl, BYTE *pbSecurityId, DWORD *pcbSecurityId, DWORD_PTR dwReserved) {
  return INET_E_DEFAULT_ACTION;
}
static HRESULT STDMETHODCALLTYPE IS_ProcessUrlAction(IInternetSecurityManager FAR *This, LPCWSTR pwszUrl, DWORD dwAction, BYTE *pPolicy,  DWORD cbPolicy, BYTE *pContext, DWORD cbContext, DWORD dwFlags, DWORD dwReserved) {
  return INET_E_DEFAULT_ACTION;
}
static HRESULT STDMETHODCALLTYPE IS_QueryCustomPolicy(IInternetSecurityManager FAR *This, LPCWSTR pwszUrl, REFGUID guidKey, BYTE **ppPolicy, DWORD *pcbPolicy, BYTE *pContext, DWORD cbContext, DWORD dwReserved) {
  return INET_E_DEFAULT_ACTION;
}
static HRESULT STDMETHODCALLTYPE IS_SetZoneMapping(IInternetSecurityManager FAR *This, DWORD dwZone, LPCWSTR lpszPattern, DWORD dwFlags) {
  return INET_E_DEFAULT_ACTION;
}
static HRESULT STDMETHODCALLTYPE IS_GetZoneMappings(IInternetSecurityManager FAR *This, DWORD dwZone, IEnumString **ppenumString, DWORD dwFlags) {
  return INET_E_DEFAULT_ACTION;
}
static IInternetSecurityManagerVtbl MyInternetSecurityManagerTable = {IS_QueryInterface, IS_AddRef, IS_Release, IS_SetSecuritySite, IS_GetSecuritySite, IS_MapUrlToZone, IS_GetSecurityId, IS_ProcessUrlAction, IS_QueryCustomPolicy, IS_SetZoneMapping, IS_GetZoneMappings};

static HRESULT STDMETHODCALLTYPE SP_QueryInterface(IServiceProvider FAR *This, REFIID riid, void **ppvObject) {
  return (Site_QueryInterface(
      (IOleClientSite *)((char *)This - sizeof(IOleClientSite) - sizeof(_IOleInPlaceSiteEx) - sizeof(_IDocHostUIHandlerEx) - sizeof(IDispatch)), riid, ppvObject));
}
static ULONG STDMETHODCALLTYPE SP_AddRef(IServiceProvider FAR *This) { return 1; }
static ULONG STDMETHODCALLTYPE SP_Release(IServiceProvider FAR *This) { return 1; }
static HRESULT STDMETHODCALLTYPE SP_QueryService(IServiceProvider FAR *This, REFGUID siid, REFIID riid, void **ppvObject) {
  if (iid_eq(siid, &webview_IID_IInternetSecurityManager) &&
      iid_eq(riid, &webview_IID_IInternetSecurityManager)) {
    *ppvObject = &((_IServiceProviderEx *)This)->mgr;
  } else {
    *ppvObject = 0;
    return (E_NOINTERFACE);
  }
  return S_OK;
}
static IServiceProviderVtbl MyServiceProviderTable = {SP_QueryInterface, SP_AddRef, SP_Release, SP_QueryService};

/* Hook the event sink up to the control (on = 1), or take it off again. */
static void webview_mshtml_events(struct webview *w, int on) {
  _IOleClientSiteEx *ex;
  IOleObject *browser;
  IConnectionPointContainer *container = NULL;
  IConnectionPoint *point = NULL;
  if ((w->priv.browser == NULL) || (*w->priv.browser == NULL)) {
    return;
  }
  ex = (_IOleClientSiteEx *)(w->priv.browser + 1);
  browser = *w->priv.browser;
  if (browser->lpVtbl->QueryInterface(browser, iid_unref(&webview_iid_cp_container),
                                      (void **)&container) != S_OK) {
    return;
  }
  if (container->lpVtbl->FindConnectionPoint(
          container, iid_unref(&webview_diid_browser_events2), &point) == S_OK) {
    if (on && (ex->events_cookie == 0)) {
      if (point->lpVtbl->Advise(point, (IUnknown *)&ex->events,
                                &ex->events_cookie) != S_OK) {
        ex->events_cookie = 0;
      }
    } else if (!on && (ex->events_cookie != 0)) {
      point->lpVtbl->Unadvise(point, ex->events_cookie);
      ex->events_cookie = 0;
    }
    point->lpVtbl->Release(point);
  }
  container->lpVtbl->Release(container);
}

static void UnEmbedBrowserObject(struct webview *w) {
  if (w->priv.browser != NULL) {
    if (*w->priv.browser != NULL) {
      webview_mshtml_events(w, 0);
      (*w->priv.browser)->lpVtbl->Close(*w->priv.browser, OLECLOSE_NOSAVE);
      (*w->priv.browser)->lpVtbl->Release(*w->priv.browser);
    }
    GlobalFree(w->priv.browser);
    w->priv.browser = NULL;
  }
  free(w->priv.ie_html);
  w->priv.ie_html = NULL;
}

static int EmbedBrowserObject(struct webview *w) {
  RECT rect;
  IWebBrowser2 *webBrowser2 = NULL;
  LPCLASSFACTORY pClassFactory = NULL;
  _IOleClientSiteEx *_iOleClientSiteEx = NULL;
  IOleObject **browser = (IOleObject **)GlobalAlloc(
      GPTR, sizeof(IOleObject *) + sizeof(_IOleClientSiteEx)); /* zeroed */
  if (browser == NULL) {
    goto error;
  }
  w->priv.browser = browser;

  _iOleClientSiteEx = (_IOleClientSiteEx *)(browser + 1);
  _iOleClientSiteEx->client.lpVtbl = &MyIOleClientSiteTable;
  _iOleClientSiteEx->inplace.inplace.lpVtbl = &MyIOleInPlaceSiteTable;
  _iOleClientSiteEx->inplace.frame.frame.lpVtbl = &MyIOleInPlaceFrameTable;
  _iOleClientSiteEx->inplace.frame.window = w->priv.hwnd;
  _iOleClientSiteEx->ui.ui.lpVtbl = &MyIDocHostUIHandlerTable;
  _iOleClientSiteEx->external.lpVtbl = &ExternalDispatchTable;
  _iOleClientSiteEx->provider.provider.lpVtbl = &MyServiceProviderTable;
  _iOleClientSiteEx->provider.mgr.mgr.lpVtbl = &MyInternetSecurityManagerTable;
  _iOleClientSiteEx->events.lpVtbl = &WebBrowserEventsTable;

  if (CoGetClassObject(iid_unref(&webview_CLSID_WebBrowser),
                       CLSCTX_INPROC_SERVER | CLSCTX_INPROC_HANDLER, NULL,
                       iid_unref(&webview_IID_IClassFactory),
                       (void **)&pClassFactory) != S_OK) {
    goto error;
  }

  if (pClassFactory == NULL) {
    goto error;
  }

  if (pClassFactory->lpVtbl->CreateInstance(pClassFactory, 0,
                                            iid_unref(&webview_IID_IOleObject),
                                            (void **)browser) != S_OK) {
    goto error;
  }
  pClassFactory->lpVtbl->Release(pClassFactory);
  pClassFactory = NULL;
  if ((*browser)->lpVtbl->SetClientSite(
          *browser, (IOleClientSite *)_iOleClientSiteEx) != S_OK) {
    goto error;
  }
  (*browser)->lpVtbl->SetHostNames(*browser, L"My Host Name", 0);

  if (OleSetContainedObject((struct IUnknown *)(*browser), TRUE) != S_OK) {
    goto error;
  }
  GetClientRect(w->priv.hwnd, &rect);
  if ((*browser)->lpVtbl->DoVerb((*browser), OLEIVERB_SHOW, NULL,
                                 (IOleClientSite *)_iOleClientSiteEx, -1,
                                 w->priv.hwnd, &rect) != S_OK) {
    goto error;
  }
  if ((*browser)->lpVtbl->QueryInterface((*browser),
                                         iid_unref(&webview_IID_IWebBrowser2),
                                         (void **)&webBrowser2) != S_OK) {
    goto error;
  }

  webBrowser2->lpVtbl->put_Left(webBrowser2, 0);
  webBrowser2->lpVtbl->put_Top(webBrowser2, 0);
  webBrowser2->lpVtbl->put_Width(webBrowser2, rect.right);
  webBrowser2->lpVtbl->put_Height(webBrowser2, rect.bottom);
  webBrowser2->lpVtbl->Release(webBrowser2);

  /* DocumentComplete, for webview_set_html(). Without it set_html still
     works, a little later (see webview_mshtml_write_tick). */
  webview_mshtml_events(w, 1);
  if (_iOleClientSiteEx->events_cookie == 0) {
    webview_print_log("the IE control took no event sink, set_html polls");
  }
  return 0;
error:
  UnEmbedBrowserObject(w); /* frees `browser` too */
  if (pClassFactory != NULL) {
    pClassFactory->lpVtbl->Release(pClassFactory);
  }
  return -1;
}

/* ------------------------------------------------------------------------
 * Showing a page
 *
 * A url is simply navigated to. A string of html (webview_set_html(), or a
 * data:text/html, url) is written into an empty document instead: the
 * control goes to about:blank, and the html is written once that has
 * finished loading. about:blank loads asynchronously, so html written
 * straight away is thrown out by the blank document arriving after it -
 * what used to happen whenever webview_set_html() came right after
 * webview_init(), before the message loop had run.
 *
 * The wait is a timer, not a loop. DocumentComplete (the event sink above)
 * brings the next tick forward, and each tick checks that the control is
 * really done - ready, not busy, on about:blank - so a second set_html, or
 * the default page webview_init() started, cannot get the html written
 * into a document that is about to be replaced.
 * ---------------------------------------------------------------------- */

#define WEBVIEW_DATA_URL_PREFIX "data:text/html,"
#define WEBVIEW_IE_WRITE_EVERY 20     /* ms between two checks             */
#define WEBVIEW_IE_WRITE_UNSEEN 1000  /* ms before trusting a load nobody
                                         saw happen (no event sink)        */
#define WEBVIEW_IE_WRITE_GIVE_UP 10000

/* 0-15 for a hex digit, -1 for anything else */
static int webview_hex_digit(char c) {
  if ((c >= '0') && (c <= '9')) {
    return c - '0';
  }
  if ((c >= 'a') && (c <= 'f')) {
    return c - 'a' + 10;
  }
  if ((c >= 'A') && (c <= 'F')) {
    return c - 'A' + 10;
  }
  return -1;
}

/* A data: url's text with %XX decoded (malloc'd). Only for real data: urls:
   webview_set_html() hands its html over exactly as it is. %XX by hand,
   because sscanf("%02x") brings MinGW's own scanf, which needs _strtoi64 -
   not in the msvcrt.dll of Windows 2000. */
static char *webview_percent_decode(const char *s) {
  char *out = (char *)malloc(strlen(s) + 1);
  char *q = out;
  int hi, lo;
  if (out == NULL) {
    return NULL;
  }
  while (*s != '\0') {
    if ((s[0] == '%') && ((hi = webview_hex_digit(s[1])) >= 0) &&
        ((lo = webview_hex_digit(s[2])) >= 0)) {
      *q++ = (char)(hi * 16 + lo);
      s += 3;
    } else {
      *q++ = *s++;
    }
  }
  *q = '\0';
  return out;
}

/* the control as IWebBrowser2 (Release it), or NULL */
static IWebBrowser2 *webview_mshtml_browser2(struct webview *w) {
  IWebBrowser2 *browser2 = NULL;
  IOleObject *browser;
  if ((w == NULL) || (w->priv.browser == NULL) || (*w->priv.browser == NULL)) {
    return NULL;
  }
  browser = *w->priv.browser;
  if (browser->lpVtbl->QueryInterface(browser,
                                      iid_unref(&webview_IID_IWebBrowser2),
                                      (void **)&browser2) != S_OK) {
    return NULL;
  }
  return browser2;
}

static int webview_mshtml_navigate(struct webview *w, const char *url) {
  IWebBrowser2 *browser2 = webview_mshtml_browser2(w);
  WCHAR *wide;
  VARIANT target;
  if (browser2 == NULL) {
    return -5;
  }
#ifdef WEBVIEW_SUPRESS_ERRORS
  browser2->lpVtbl->put_Silent(browser2, VARIANT_TRUE);
#endif
  wide = webview_to_utf16(url);
  if (wide == NULL) {
    browser2->lpVtbl->Release(browser2);
    return -6;
  }
  VariantInit(&target);
  target.vt = VT_BSTR;
  target.bstrVal = SysAllocString(wide);
  GlobalFree(wide);
  if (target.bstrVal == NULL) {
    browser2->lpVtbl->Release(browser2);
    return -6;
  }
  browser2->lpVtbl->Navigate2(browser2, &target, 0, 0, 0, 0);
  VariantClear(&target);
  browser2->lpVtbl->Release(browser2);
  return 0;
}

/* The window.webview bus and a window.webview.__bind("name") for every
   bound function, as one script (malloc'd): what WebView2 gives each page
   through its init scripts. */
static char *webview_mshtml_bindings_js(struct webview *w) {
  struct webview_lbuf b;
  int i;
  memset(&b, 0, sizeof(b));
  webview_lbuf_puts(&b, WEBVIEW_JS_BOOTSTRAP);
  for (i = 0; i < w->priv.binding_count; i++) {
    char *escaped = webview_json_escape(w->priv.bindings[i].name);
    if (escaped != NULL) {
      webview_lbuf_puts(&b, "window.webview.__bind(");
      webview_lbuf_puts(&b, escaped);
      webview_lbuf_puts(&b, ");");
      free(escaped);
    }
  }
  if (b.failed) {
    free(b.p);
    return NULL;
  }
  return b.p;
}

/* Write the waiting html into the document that is there now. In front of
   the page's first script go the legacy runtime and then the bus with the
   bound functions, so a page that calls app.hello() while it starts finds
   it, as it would on WebView2. */
static void webview_mshtml_write(struct webview *w, IWebBrowser2 *browser2) {
  char *html = w->priv.ie_html;
  char *prelude;
  char *translated = NULL;
  char *page;
  const char *text;
  IDispatch *document = NULL;
  IHTMLDocument2 *html_doc = NULL;
  SAFEARRAY *array = NULL;
  VARIANT *item;
  WCHAR *wide;
  BSTR bstr = NULL;

  w->priv.ie_html = NULL;
  if (html == NULL) {
    return;
  }
  prelude = webview_mshtml_bindings_js(w);
  if (prelude != NULL) {
    translated = webview_legacy_script(prelude, strlen(prelude),
                                       "the window.webview bootstrap");
  }
  page = webview_legacy_html_with(html, strlen(html),
                                  (translated != NULL) ? translated : prelude,
                                  NULL);
  text = (page != NULL) ? page : html;

  if ((browser2->lpVtbl->get_Document(browser2, &document) == S_OK) &&
      (document != NULL) &&
      (document->lpVtbl->QueryInterface(document,
                                        iid_unref(&webview_IID_IHTMLDocument2),
                                        (void **)&html_doc) == S_OK)) {
    wide = webview_to_utf16(text);
    if (wide != NULL) {
      bstr = SysAllocString(wide);
      GlobalFree(wide);
    }
    array = SafeArrayCreate(VT_VARIANT, 1, (SAFEARRAYBOUND *)&ArrayBound);
    if ((bstr != NULL) && (array != NULL) &&
        (SafeArrayAccessData(array, (void **)&item) == S_OK)) {
      item->vt = VT_BSTR;
      item->bstrVal = bstr; /* the array owns it from here */
      bstr = NULL;
      SafeArrayUnaccessData(array);
      html_doc->lpVtbl->write(html_doc, array);
      html_doc->lpVtbl->close(html_doc);
    } else {
      webview_print_log("set_html: out of memory writing the page");
    }
    if (array != NULL) {
      SafeArrayDestroy(array);
    }
    if (bstr != NULL) {
      SysFreeString(bstr);
    }
    html_doc->lpVtbl->Release(html_doc);
  } else {
    webview_print_log("set_html: the control has no document to write into");
  }
  if (document != NULL) {
    document->lpVtbl->Release(document);
  }
  free(page);
  free(translated);
  free(prelude);
  free(html);
  webview_page_is_there(w); /* the scripts that waited for it (wv_api.inl) */
}

/* WEBVIEW_IE_WRITE_TIMER: write the waiting html once about:blank is the
   document that stays. Returns 1 to be asked again. */
static int webview_mshtml_write_tick(struct webview *w) {
  IWebBrowser2 *browser2;
  READYSTATE state = READYSTATE_UNINITIALIZED;
  VARIANT_BOOL busy = VARIANT_TRUE;
  BSTR location = NULL;
  DWORD waited;
  int ready;
  int blank = 0;

  if ((w == NULL) || (w->priv.ie_html == NULL)) {
    return 0;
  }
  browser2 = webview_mshtml_browser2(w);
  if (browser2 == NULL) {
    return 0;
  }
  browser2->lpVtbl->get_ReadyState(browser2, &state);
  browser2->lpVtbl->get_Busy(browser2, &busy);
  if ((browser2->lpVtbl->get_LocationURL(browser2, &location) == S_OK) &&
      (location != NULL)) {
    blank = (_wcsnicmp(location, L"about:blank", 11) == 0);
    SysFreeString(location);
  }
  ready = (state == READYSTATE_COMPLETE) && (busy == VARIANT_FALSE) && blank;
  if (!ready) {
    w->priv.ie_html_seen = 1; /* the load is under way */
  }
  waited = GetTickCount() - w->priv.ie_html_since;
  /* Ready, after the load was seen happening (an event, or a tick while it
     was still going) - so not a ready state left over from before the
     navigation began. A load too quick for any tick and with no event is
     trusted after a second. */
  if (ready && (w->priv.ie_html_seen || (waited >= WEBVIEW_IE_WRITE_UNSEEN))) {
    webview_mshtml_write(w, browser2);
    browser2->lpVtbl->Release(browser2);
    return 0;
  }
  if (waited >= WEBVIEW_IE_WRITE_GIVE_UP) {
    webview_print_log("set_html: about:blank did not finish loading in 10 "
                      "seconds, writing the page anyway");
    webview_mshtml_write(w, browser2);
    browser2->lpVtbl->Release(browser2);
    return 0;
  }
  browser2->lpVtbl->Release(browser2);
  return 1;
}

/* The html is kept, about:blank loaded, and the timer writes the html. The
   html is used exactly as it is: nothing is decoded. */
static int webview_mshtml_show_html(struct webview *w, const char *html) {
  size_t n;
  char *copy;
  if ((w == NULL) || (html == NULL) || (w->priv.hwnd == NULL)) {
    return -1;
  }
  n = strlen(html) + 1;
  copy = (char *)malloc(n);
  if (copy == NULL) {
    return -1;
  }
  memcpy(copy, html, n);
  /* before navigating: a quick about:blank may report back at once */
  free(w->priv.ie_html);
  w->priv.ie_html = copy;
  w->priv.ie_html_since = GetTickCount();
  w->priv.ie_html_seen = 0;
  if (webview_mshtml_navigate(w, "about:blank") != 0) {
    free(w->priv.ie_html);
    w->priv.ie_html = NULL;
    return -1;
  }
  SetTimer(w->priv.hwnd, WEBVIEW_IE_WRITE_TIMER, WEBVIEW_IE_WRITE_EVERY, NULL);
  return 0;
}

static int DisplayHTMLPage(struct webview *w) {
  const char *url = webview_check_url(w->url);
  size_t prefix = strlen(WEBVIEW_DATA_URL_PREFIX);
  if (strncmp(url, WEBVIEW_DATA_URL_PREFIX, prefix) == 0) {
    char *html = webview_percent_decode(url + prefix);
    int r;
    if (html == NULL) {
      return -6;
    }
    r = webview_mshtml_show_html(w, html);
    free(html);
    return r;
  }
  /* a url: html still waiting for its about:blank is not wanted any more */
  free(w->priv.ie_html);
  w->priv.ie_html = NULL;
  return webview_mshtml_navigate(w, url);
}

#define WEBVIEW_KEY_FEATURE_BROWSER_EMULATION                                  \
  "Software\\Microsoft\\Internet "                                             \
  "Explorer\\Main\\FeatureControl\\FEATURE_BROWSER_EMULATION"

static int webview_fix_ie_compat_mode() {
  HKEY hKey;
  /* The newest mode this IE has: an IE8 does not know 11000 and would stay
     in IE7 mode (no JSON, no str[i], no querySelector). IE6 has no modes. */
  int major = webview_ie_major();
  DWORD ie_version = (major >= 11)  ? 11000
                     : (major == 10) ? 10000
                     : (major == 9)  ? 9000
                     : (major == 8)  ? 8000
                                     : 7000;
  char appname[MAX_PATH + 1];
  char *p;
  if (GetModuleFileNameA(NULL, appname, MAX_PATH + 1) == 0) {
    return -1;
  }
  for (p = &appname[strlen(appname) - 1]; p != appname && *p != '\\'; p--) {
  }
  p++;
  if (RegCreateKeyA(HKEY_CURRENT_USER, WEBVIEW_KEY_FEATURE_BROWSER_EMULATION,
                    &hKey) != ERROR_SUCCESS) {
    return -1;
  }
  if (RegSetValueExA(hKey, p, 0, REG_DWORD, (BYTE *)&ie_version,
                     sizeof(ie_version)) != ERROR_SUCCESS) {
    RegCloseKey(hKey);
    return -1;
  }
  RegCloseKey(hKey);
  return 0;
}
