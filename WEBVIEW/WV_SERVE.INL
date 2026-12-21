/******************************************************************************\
# INL - WV_SERVE                                 #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/09/30 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/11/27 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/* ---------------------------------------------------------------------------
 * WV_SERVE.INL - a folder of HTML, CSS and JS, served at a real origin
 *
 *     webview_serve_folder("frontend");     before webview_init(), relative
 *                                             to the exe or absolute
 *     w.url = "/index.html";                 a root path: the folder's root
 *
 * WHY: a page opened as file:///C:/app/frontend/index.html resolves the two
 * kinds of path differently from a web server:
 *
 *     <link href="css/page.css">      relative to the HTML file - works
 *     <link href="/css/page.css">     relative to the ROOT - and the root of
 *                                     a file:/// url is the drive, C:\
 *
 * Served at an origin, the folder IS the root, so both work as they do on
 * any web server, a page in a subfolder can reach the shared files with
 * "/css/...", and the page gets what file:/// does not have: a real origin
 * for fetch(), localStorage and modules.
 *
 * WHERE:
 *     WebView2   https://app.example/   SetVirtualHostNameToFolderMapping,
 *                                       WebView2 runtime 1.0.864 or later
 *     IE         http://app.example/    a urlmon namespace handler: urlmon
 *                                       asks it about every http: address,
 *                                       it answers for app.example only.
 *                                       http, not https: IE would warn about
 *                                       "secure and nonsecure items".
 *
 * app.example: .example is reserved for exactly this (RFC 2606) and never
 * resolves on the internet, so no real site is hidden behind it. Define
 * WEBVIEW_SERVE_HOST before including WEBVIEW.H to use another name.
 *
 * Only that folder and what is under it: ".." in a path, a drive letter or
 * a backslash is refused. Other origins cannot read the files (WebView2:
 * COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_DENY).
 *
 * Included by WEBVIEW.H after WV_PATHS.INL. Not meant to be compiled on its
 * own.
 * -------------------------------------------------------------------------*/

#ifndef WEBVIEW_SERVE_HOST
#define WEBVIEW_SERVE_HOST "app.example"
#endif /* !WEBVIEW_SERVE_HOST */

static WCHAR	webview_serve_root[WEBVIEW_PATH_MAX]; /* no trailing slash */
static int		webview_serve_on = 0;
static char		webview_serve_status[200] = "off";

/* -------------------------------------------------------------- the API */

/* Serve `folder` (relative to the exe, or absolute) at the app's origin.
   Call it before webview_init(). Returns -1 if the folder does not exist. */
WEBVIEW_API int
	webview_serve_folder(const char *folder)
{
	WCHAR	exe[WEBVIEW_PATH_MAX], *wfolder, *slash;
	size_t	n;
	DWORD	attributes;

	if ((folder == NULL) || (folder[0] == '\0'))
	{
		webview_serve_on = 0;
		return (-1);
	}

	wfolder = webview_to_utf16(folder);

	if (wfolder == NULL)
		return (-1);

	if ((wfolder[0] != L'\0') && (wfolder[1] == L':'))
		wvp_fmt(webview_serve_root, WEBVIEW_PATH_MAX, L"%ls", wfolder);
	else if ((wfolder[0] == L'\\') && (wfolder[1] == L'\\'))
		wvp_fmt(webview_serve_root, WEBVIEW_PATH_MAX, L"%ls", wfolder);
	else
	{ /* next to the exe */
		GetModuleFileNameW(NULL, exe, WEBVIEW_PATH_MAX);
		exe[WEBVIEW_PATH_MAX - 1] = L'\0';
		slash = wcsrchr(exe, L'\\');

		if (slash != NULL)
			*slash = L'\0';

		wvp_fmt(
			webview_serve_root,
			WEBVIEW_PATH_MAX,
			L"%ls\\%ls",
			exe,
			wfolder
		);
	}

	GlobalFree(wfolder);

	for (n = 0; webview_serve_root[n] != L'\0'; n++)
		if (webview_serve_root[n] == L'/')
			webview_serve_root[n] = L'\\';

	while ((n > 3) && (webview_serve_root[n - 1] == L'\\'))
		webview_serve_root[--n] = L'\0';

	attributes = GetFileAttributesW(webview_serve_root);

	if (
		(attributes == INVALID_FILE_ATTRIBUTES) ||
		!(attributes & FILE_ATTRIBUTE_DIRECTORY)
	)
	{
		snprintf(
			webview_serve_status,
			sizeof(webview_serve_status),
			"off: the folder %s was not found",
			folder
		);
		webview_print_log(webview_serve_status);
		webview_serve_on = 0;
		return (-1);
	}

	webview_serve_on = 1;
	snprintf(
		webview_serve_status,
		sizeof(webview_serve_status),
		"serving %s",
		folder
	);
	return (0);
}

/* "https://app.example" on WebView2, "http://app.example" on IE; "" when
   no folder is served. */
WEBVIEW_API const char *
	webview_serve_origin(void)
{
	if (!webview_serve_on)
		return ("");

	return (
		webview_webview2_enabled ? "https://" WEBVIEW_SERVE_HOST :
								   "http://" WEBVIEW_SERVE_HOST
	);
}

/* What happened: "off", "serving frontend", or why it failed. */
WEBVIEW_API const char *
	webview_serve_info(void)
{
	return (webview_serve_status);
}

/* A root path ("/index.html") becomes the full address in the served
   folder; anything else is left alone. webview_check_url() calls this, so
   w.url can simply be "/index.html". */
static const char *
	webview_serve_map(const char *url)
{
	static char	full[2048];

	if (
		!webview_serve_on ||
		(url == NULL) ||
		(url[0] != '/') ||
		(url[1] == '/')
	)
		return (url);

	snprintf(full, sizeof(full), "%s%s", webview_serve_origin(), url);
	return (full);
}

/* ------------------------------------------------------------ WebView2 */

/* Called when the WebView2 control exists, before its first navigation. */
static void
	webview_serve_apply_webview2(ICoreWebView2 *view)
{
	ICoreWebView2_3	*view3 = NULL;
	HRESULT			hr;

	if (!webview_serve_on || (view == NULL))
		return ;

	hr = view->lpVtbl->QueryInterface(
		view,
		iid_unref(&IID_ICoreWebView2_3),
		(void **)&view3
	);

	if (FAILED(hr) || (view3 == NULL))
	{
		snprintf(
			webview_serve_status,
			sizeof(webview_serve_status),
			"off: this WebView2 runtime cannot map a folder (needs "
			"1.0.864 or later)"
		);
		webview_print_log(webview_serve_status);
		return ;
	}

	hr = view3->lpVtbl->SetVirtualHostNameToFolderMapping(
		view3,
		L"" WEBVIEW_SERVE_HOST,
		webview_serve_root,
		COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_DENY
	);
	view3->lpVtbl->Release(view3);

	if (FAILED(hr))
	{
		snprintf(
			webview_serve_status,
			sizeof(webview_serve_status),
			"off: SetVirtualHostNameToFolderMapping failed, 0x%08lX",
			(unsigned long)hr
		);
	}
	else
	{
		snprintf(
			webview_serve_status,
			sizeof(webview_serve_status),
			"serving at https://" WEBVIEW_SERVE_HOST "/ (WebView2)"
		);
	}

	webview_print_log(webview_serve_status);
}

/* ------------------------------------------------------------------ IE
 *
 * A urlmon namespace handler for http:. urlmon creates one of these for
 * every http address; Start() takes the ones on app.example and sends the
 * rest back with INET_E_USE_DEFAULT_PROTOCOLHANDLER, so the network is not
 * touched. A file is read whole and handed over in one piece. The MIME type
 * it reports is what puts the legacy JS filter (WV_LEGACY.INL) in front of
 * HTML and scripts, as for any other page.
 * -------------------------------------------------------------------------*/

/* made up for this handler, next to the legacy filter's */
static const CLSID webview_CLSID_serve = {
	0X5E1D2F3A,
	0X6B7C,
	0X4D8E,
	{ 0X9F, 0X01, 0X23, 0X45, 0X67, 0X89, 0XAB, 0XC3 }
};

typedef struct webview_serve_request
{
	IInternetProtocolVtbl	*lpVtbl;
	LONG					refs;
	IInternetProtocolSink	*sink;
	unsigned char			*data; /* the whole file */
	DWORD					size, pos;
}	webview_serve_request;

static const struct
{
	const char	*extension;
	const WCHAR	*mime;
} webview_serve_types[] = { { ".html", L"text/html" },
							{ ".htm", L"text/html" },
							{ ".js", L"application/javascript" },
							{ ".mjs", L"application/javascript" },
							{ ".css", L"text/css" },
							{ ".json", L"application/json" },
							{ ".svg", L"image/svg+xml" },
							{ ".png", L"image/png" },
							{ ".jpg", L"image/jpeg" },
							{ ".jpeg", L"image/jpeg" },
							{ ".gif", L"image/gif" },
							{ ".webp", L"image/webp" },
							{ ".ico", L"image/x-icon" },
							{ ".txt", L"text/plain" },
							{ ".wasm", L"application/wasm" },
							{ ".woff", L"font/woff" },
							{ ".woff2", L"font/woff2" },
							{ NULL, NULL } };

static const WCHAR *
	webview_serve_mime(const char *path)
{
	const char	*dot = strrchr(path, '.');
	int			i;

	if (dot != NULL)
	{
		for (i = 0; webview_serve_types[i].extension != NULL; i++)
			if (_stricmp(dot, webview_serve_types[i].extension) == 0)
				return (webview_serve_types[i].mime);
	}

	return (L"application/octet-stream");
}

/* The path part of "http://app.example/a/b.css?x#y" as "a\b.css", decoded;
   NULL when the address is not ours or tries to leave the folder.
   *path_out is "a/b.css" for the MIME type. */
static WCHAR *
	webview_serve_file_of(const WCHAR *url, char *path_out, size_t path_size)
{
	static const char	prefix[] = "http://" WEBVIEW_SERVE_HOST;
	char				*u8, *p, *q, *end;
	WCHAR				*wide = NULL, *full = NULL;
	size_t				n;
	u8 = webview_from_utf16((wchar_t *)url);

	if (u8 == NULL)
		return (NULL);

	n = strlen(prefix);

	if ((_strnicmp(u8, prefix, n) != 0) || ((u8[n] != '/') && (u8[n] != '\0')))
	{
		GlobalFree(u8);
		return (NULL); /* another host, or app.example.com and the like */
	}

	p = u8 + n;
	end = p + strcspn(p, "?#");
	*end = '\0';

	/* %XX by hand, in place */
	for (q = p; *p != '\0'; p++, q++)
	{
		int	hi, lo;

		if (
			(p[0] == '%') &&
			((hi = webview_hex_digit(p[1])) >= 0) &&
			((lo = webview_hex_digit(p[2])) >= 0)
		)
		{
			*q = (char)(hi * 16 + lo);
			p += 2;
		}
		else
			*q = *p;
	}

	*q = '\0';
	p = u8 + n;

	if ((*p == '\0') || (p[strlen(p) - 1] == '/'))
	{
		/* "/" and "/pages/" are their index.html */
		size_t	used = strlen(u8);
		char	*grown = (char *)GlobalAlloc(GMEM_FIXED, used + 16);

		if (grown == NULL)
		{
			GlobalFree(u8);
			return (NULL);
		}

		snprintf(
			grown,
			used + 16,
			"%s%sindex.html",
			u8,
			(*p == '\0') ? "/" : ""
		);
		GlobalFree(u8);
		u8 = grown;
		p = u8 + n;
	}

	/* nothing that steps out of the folder */
	if (
		strstr(p, "/../") ||
		(strcmp(p, "/..") == 0) ||
		((strlen(p) >= 3) && (strcmp(p + strlen(p) - 3, "/..") == 0)) ||
		strchr(p, '\\') ||
		strchr(p, ':')
	)
	{
		GlobalFree(u8);
		return (NULL);
	}

	snprintf(path_out, path_size, "%s", p + 1);

	for (q = p; *q != '\0'; q++)
		if (*q == '/')
			*q = '\\';

	wide = webview_to_utf16(p);
	GlobalFree(u8);

	if (wide == NULL)
		return (NULL);

	n = wcslen(webview_serve_root) + wcslen(wide) + 1;
	full = (WCHAR *)GlobalAlloc(GMEM_FIXED, n * sizeof(WCHAR));

	if (full != NULL)
		wvp_fmt(full, n, L"%ls%ls", webview_serve_root, wide);

	GlobalFree(wide);
	return (full);
}

/* the whole file, or NULL */
static unsigned char *
	webview_serve_read(const WCHAR *file, DWORD *size)
{
	HANDLE			h;
	DWORD			high = 0, got = 0;
	unsigned char	*data;
	*size = 0;
	h = CreateFileW(
		file,
		GENERIC_READ,
		FILE_SHARE_READ | FILE_SHARE_WRITE,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (h == INVALID_HANDLE_VALUE)
		return (NULL);

	*size = GetFileSize(h, &high);

	if ((high != 0) || (*size > (256u << 20)))
	{ /* 256 MB is plenty */
		CloseHandle(h);
		return (NULL);
	}

	data = (unsigned char *)malloc(*size ? *size : 1);

	if (
		(data != NULL) &&
		*size &&
		(!ReadFile(h, data, *size, &got, NULL) || (got != *size))
	)
	{
		free(data);
		data = NULL;
	}

	CloseHandle(h);
	return (data);
}

static HRESULT STDMETHODCALLTYPE
	WvServe_QueryInterface(IInternetProtocol *This, REFIID riid, void **ppv)
{
	if (
		iid_eq(riid, &webview_IID_IUnknown) ||
		iid_eq(riid, &webview_IID_IInternetProtocolRoot) ||
		iid_eq(riid, &webview_IID_IInternetProtocol)
	)
	{
		*ppv = This;
		This->lpVtbl->AddRef(This);
		return (S_OK);
	}

	*ppv = NULL;
	return (E_NOINTERFACE);
}

static ULONG STDMETHODCALLTYPE
	WvServe_AddRef(IInternetProtocol *This)
{
	return ((ULONG)InterlockedIncrement(&((webview_serve_request *)This)->refs)
	);
}

static ULONG STDMETHODCALLTYPE
	WvServe_Release(IInternetProtocol *This)
{
	webview_serve_request	*r = (webview_serve_request *)This;
	LONG					left = InterlockedDecrement(&r->refs);

	if (left == 0)
	{
		if (r->sink != NULL)
			r->sink->lpVtbl->Release(r->sink);

		free(r->data);
		free(r);
	}

	return ((ULONG)left);
}

static HRESULT STDMETHODCALLTYPE
	WvServe_Start(
		IInternetProtocol *This,
		LPCWSTR url,
		IInternetProtocolSink *sink,
		IInternetBindInfo *info,
		DWORD flags,
		HANDLE_PTR reserved
	)
{
	webview_serve_request	*r = (webview_serve_request *)This;
	char					path[512];
	WCHAR					*file;
	(void)info;
	(void)flags;
	(void)reserved;

	if (!webview_serve_on)
		return (INET_E_USE_DEFAULT_PROTOCOLHANDLER);

	path[0] = '\0';
	file = webview_serve_file_of(url, path, sizeof(path));

	if (file == NULL)
	{
		/* not app.example: the real http handler takes it. app.example with a
       path out of the folder: a plain 404 */
		char	*u8 = webview_from_utf16((wchar_t *)url);
		int ours = (u8 != NULL) &&
			(_strnicmp(
				 u8,
				 "http://" WEBVIEW_SERVE_HOST "/",
				 strlen("http://" WEBVIEW_SERVE_HOST "/")
			 ) == 0);

		if (u8 != NULL)
			GlobalFree(u8);

		if (!ours)
			return (INET_E_USE_DEFAULT_PROTOCOLHANDLER);

		sink->lpVtbl->ReportResult(sink, INET_E_RESOURCE_NOT_FOUND, 404, NULL);
		return (INET_E_RESOURCE_NOT_FOUND);
	}

	r->data = webview_serve_read(file, &r->size);
	GlobalFree(file);

	if (r->data == NULL)
	{
		sink->lpVtbl->ReportResult(sink, INET_E_RESOURCE_NOT_FOUND, 404, NULL);
		return (INET_E_RESOURCE_NOT_FOUND);
	}

	r->pos = 0;
	r->sink = sink;
	sink->lpVtbl->AddRef(sink);
	sink->lpVtbl->ReportProgress(
		sink,
		BINDSTATUS_MIMETYPEAVAILABLE,
		webview_serve_mime(path)
	);
	sink->lpVtbl->ReportProgress(
		sink,
		BINDSTATUS_VERIFIEDMIMETYPEAVAILABLE,
		webview_serve_mime(path)
	);
	sink->lpVtbl->ReportData(
		sink,
		BSCF_FIRSTDATANOTIFICATION | BSCF_LASTDATANOTIFICATION |
			BSCF_DATAFULLYAVAILABLE,
		r->size,
		r->size
	);
	sink->lpVtbl->ReportResult(sink, S_OK, 200, NULL);
	return (S_OK);
}

static HRESULT STDMETHODCALLTYPE
	WvServe_Continue(IInternetProtocol *This, PROTOCOLDATA *data)
{
	(void)This;
	(void)data;
	return (S_OK);
}

static HRESULT STDMETHODCALLTYPE
	WvServe_Abort(IInternetProtocol *This, HRESULT reason, DWORD options)
{
	webview_serve_request	*r = (webview_serve_request *)This;
	(void)options;

	if (r->sink != NULL)
		r->sink->lpVtbl->ReportResult(r->sink, reason, 0, NULL);

	return (S_OK);
}

static HRESULT STDMETHODCALLTYPE
	WvServe_Terminate(IInternetProtocol *This, DWORD options)
{
	webview_serve_request	*r = (webview_serve_request *)This;
	(void)options;

	if (r->sink != NULL)
	{
		r->sink->lpVtbl->Release(r->sink);
		r->sink = NULL;
	}

	return (S_OK);
}

static HRESULT STDMETHODCALLTYPE
	WvServe_Suspend(IInternetProtocol *This)
{
	(void)This;
	return (E_NOTIMPL);
}

static HRESULT STDMETHODCALLTYPE
	WvServe_Resume(IInternetProtocol *This)
{
	(void)This;
	return (E_NOTIMPL);
}

/* S_FALSE once the last byte has gone */
static HRESULT STDMETHODCALLTYPE
	WvServe_Read(IInternetProtocol *This, void *buffer, ULONG want, ULONG *got)
{
	webview_serve_request	*r = (webview_serve_request *)This;
	ULONG					n = 0;

	if ((r->data != NULL) && (r->pos < r->size))
	{
		n = r->size - r->pos;

		if (n > want)
			n = want;

		memcpy(buffer, r->data + r->pos, n);
		r->pos += n;
	}

	if (got != NULL)
		*got = n;

	return ((r->pos >= r->size) ? S_FALSE : S_OK);
}

static HRESULT STDMETHODCALLTYPE
	WvServe_Seek(
		IInternetProtocol *This,
		LARGE_INTEGER move,
		DWORD origin,
		ULARGE_INTEGER *at
	)
{
	(void)This;
	(void)move;
	(void)origin;
	(void)at;
	return (E_FAIL);
}

static HRESULT STDMETHODCALLTYPE
	WvServe_LockRequest(IInternetProtocol *This, DWORD options)
{
	(void)This;
	(void)options;
	return (S_OK);
}

static HRESULT STDMETHODCALLTYPE
	WvServe_UnlockRequest(IInternetProtocol *This)
{
	(void)This;
	return (S_OK);
}

static IInternetProtocolVtbl webview_serve_vtbl = {
	WvServe_QueryInterface, WvServe_AddRef,   WvServe_Release,
	WvServe_Start,          WvServe_Continue, WvServe_Abort,
	WvServe_Terminate,      WvServe_Suspend,  WvServe_Resume,
	WvServe_Read,           WvServe_Seek,     WvServe_LockRequest,
	WvServe_UnlockRequest
};

/* the class factory: one request object per address */
static HRESULT STDMETHODCALLTYPE
	WvServeFactory_CreateInstance(
		IClassFactory *This,
		IUnknown *outer,
		REFIID riid,
		void **ppv
	)
{
	webview_serve_request	*r;
	HRESULT					hr;
	(void)This;
	*ppv = NULL;

	if (outer != NULL)
		return (CLASS_E_NOAGGREGATION);

	r = (webview_serve_request *)calloc(1, sizeof(webview_serve_request));

	if (r == NULL)
		return (E_OUTOFMEMORY);

	r->lpVtbl = &webview_serve_vtbl;
	r->refs = 1;
	hr = WvServe_QueryInterface((IInternetProtocol *)r, riid, ppv);
	WvServe_Release((IInternetProtocol *)r);
	return (hr);
}

static IClassFactoryVtbl webview_serve_factory_vtbl = {
	WvFactory_QueryInterface,
	WvFactory_AddRef,
	WvFactory_Release,
	WvServeFactory_CreateInstance,
	WvFactory_LockServer
};

static struct
{
	IClassFactoryVtbl	*lpVtbl;
} webview_serve_factory = { &webview_serve_factory_vtbl };

/* IE: answer for app.example from now on, in this process. Once. */
static void
	webview_serve_register_ie(void)
{
	static int	done = 0;
	typedef HRESULT (WINAPI *GetSessionFn)(DWORD, IInternetSession **, DWORD);
	HMODULE				urlmon;
	GetSessionFn		get_session;
	IInternetSession	*session = NULL;
	HRESULT				hr;

	if (done || !webview_serve_on)
		return ;

	done = 1;
	urlmon = LoadLibraryA("urlmon.dll");
	get_session = (urlmon != NULL) ?
		(GetSessionFn)GetProcAddress(urlmon, "CoInternetGetSession") :
		NULL;

	if (
		(get_session == NULL) ||
		(get_session(0, &session, 0) != S_OK) ||
		(session == NULL)
	)
	{
		snprintf(
			webview_serve_status,
			sizeof(webview_serve_status),
			"off: no urlmon session (IE)"
		);
		webview_print_log(webview_serve_status);
		return ;
	}

	hr = session->lpVtbl->RegisterNameSpace(
		session,
		(IClassFactory *)&webview_serve_factory,
		iid_unref(&webview_CLSID_serve),
		L"http",
		0,
		NULL,
		0
	);
	session->lpVtbl->Release(session);

	if (FAILED(hr))
	{
		snprintf(
			webview_serve_status,
			sizeof(webview_serve_status),
			"off: RegisterNameSpace failed, 0x%08lX",
			(unsigned long)hr
		);
	}
	else
	{
		snprintf(
			webview_serve_status,
			sizeof(webview_serve_status),
			"serving at http://" WEBVIEW_SERVE_HOST "/ (IE)"
		);
	}

	webview_print_log(webview_serve_status);
}
