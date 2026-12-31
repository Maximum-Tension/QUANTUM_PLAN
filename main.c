/******************************************************************************\
# C - QUANTUM_PLAN                               #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/19 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/31 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                        QUANTUM PLAN (IT PLANNER)                         |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| THE MAP OF A COMPANY'S IT: EVERY PC, SERVER, SWITCH, PRINTER AND PHONE,  |*|
|*| WHERE IT STANDS, WHAT IS INSIDE IT AND HOW IT IS CONNECTED, IN ONE       |*|
|*| ENCRYPTED PROJECT FILE. BUILT ON WEBVIEW-C: THE PAGE (frontend\) DRAWS   |*|
|*| AND EDITS THE MAPS, THIS FILE GIVES IT WHAT A WEB PAGE CAN NOT DO        |*|
|*| (MODULES\COMMANDS.H): THE PROJECT FILE, STARTING INWAY, THE CLIPBOARD.   |*|
|*| THE PAGE IS COMPILED IN BY MAKE.bat, SO THE RESULT IS ONE EXE.           |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [PAGE (JAVASCRIPT)]                                                 : *|
|* : 1|                                                                     : *|
|* : 2| await qp.call("project.open", {path, password, mode: "normal"});    : *|
|* : 3| await qp.state();                                                   : *|
|* : 4| await qp.browse("open", "Open a project");                          : *|
|* : 5| await qp.setting("language", "tr");                                 : *|
|* : 6| await qp.update_check();                                            : *|
|* : 7| window.webview.send("win:move");                                    : *|
|* : 8| window.webview.send("win:private:1");                               : *|
|* : 9| window.webview.on("dropped", fn);                                   : *|
|* :10| window.webview.on("session_lock", fn);                              : *|
|* :11| window.webview.on("close_request", fn);                             : *|
|* :12|                                                                     : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

/* **************************** [v] INCLUDES [v] **************************** */
#include "WEBVIEW/WEBVIEW.H"
/******* "^^^^^^^^^^^^^^^^^^"
 * struct webview;
 * typedef struct webview2_struct	webview2;
 * #define WEBVIEW_ON
 * #define WEBVIEW_OFF
 * #define WEBVIEW_WINDOW_ALPHA
 * #define WEBVIEW_WINDOW_GLASS
 * #define WEBVIEW_BACKEND_WEBVIEW2
 * #define WEBVIEW_CGLASS_BACKDROP
 * WEBVIEW_API int					webview_init(struct webview *);
 * WEBVIEW_API int					webview_loop(struct webview *, int);
 * WEBVIEW_API void					webview_exit(struct webview *);
 * WEBVIEW_API void					webview_terminate(struct webview *);
 * WEBVIEW_API int					webview_set_html(
 * 	struct webview *, const char *
 * );
 * WEBVIEW_API int					webview_bind(
 * 	struct webview *, const char *, webview_bind_fn, void *
 * );
 * WEBVIEW_API int					webview_return(
 * 	struct webview *, const char *, int, const char *
 * );
 * WEBVIEW_API void					webview_dispatch(
 * 	struct webview *, webview_dispatch_fn, void *
 * );
 * WEBVIEW_API int					webview_emit(
 * 	struct webview *, const char *, const char *
 * );
 * WEBVIEW_API void					webview_dialog(
 * 	struct webview *, enum webview_dialog_type, int, const char *,
 * 	const char *, char *, size_t
 * );
 * WEBVIEW_API int					webview_backend(struct webview *);
 * WEBVIEW_API void					webview_set_backend_policy(int);
 * WEBVIEW_API int					webview_log_file(const char *);
 * WEBVIEW_API void					webview_set_glass_dark(int);
 * WEBVIEW_API void					webview_prefer_transparent(int);
 * WEBVIEW_API int					webview_runtime_transparency_broken(void);
 * WEBVIEW_API int					webview_window_transparency(
 * 	struct webview *, int
 * );
 * WEBVIEW_API void					webview_window_set_corner_radius(
 * 	struct webview *, int
 * );
 * WEBVIEW_API int					webview_compositor_glass_start(
 * 	struct webview *, int
 * );
 * WEBVIEW_API int					webview_compositor_glass_set(
 * 	struct webview *, float, float, float
 * );
 * WEBVIEW_API int					webview_compositor_glass_rects(
 * 	struct webview *, const char *
 * );
 * WEBVIEW_API const char			*webview_compositor_glass_status(void);
 * WEBVIEW_API UINT					webview_window_dpi(HWND);
 * static int						iid_eq(REFIID, const IID *);
 */
#include "WEBVIEW/WV_VALUE.H"
/******* "^^^^^^^^^^^^^^^^^^^"
 * typedef struct wv_value	wv_value;
 * static wv_value			*wv_parse(const char *);
 * static char				*wv_json(const wv_value *);
 * static void				wv_free(wv_value *);
 * static wv_value			*wv_at(const wv_value *, int);
 * static const char		*wv_string(const wv_value *);
 */
#include "MODULES/COMMANDS.H"
/******* "^^^^^^^^^^^^^^^^^^^"
 * typedef struct S_JSON	S_JSON;
 * static S_SETTINGS		G_SETTINGS;
 * static char				*COMMAND_RUN(const char *);
 * #define AGENT_FLAG
 * static int				AGENT_HELPER(void);
 * static void				(*G_AGENT_TELL)(const char *);
 * static void				PROJECT_INIT(void);
 * static void				PROJECT_END(void);
 * static void				SETTINGS_LOAD(void);
 * static int				SETTINGS_SET(const char *, const char *);
 * static void				SETTINGS_JSON(S_JSON *);
 * static void				SETTINGS_PAGE_JSON(S_JSON *);
 * static void				SETTINGS_WINDOW_SAVE(HWND);
 * static void				SETTINGS_WINDOW_RESTORE(HWND, int, int);
 */
#include "MODULES/WINDOW.H"
/******* "^^^^^^^^^^^^^^^^^"
 * static struct S_WINDOW_FULL	G_WINDOW_FULL;
 * static int					WINDOW_CLOAK(HWND, int);
 * static HHOOK					WINDOW_UNSEEN(HHOOK);
 * static void					WINDOW_BUTTONS(HWND);
 * static void					WINDOW_MINMAX(HWND, MINMAXINFO *);
 * static void					WINDOW_HOLD(HWND, WINDOWPOS *);
 * static void					WINDOW_FIT(HWND);
 * static void					WINDOW_FULL(HWND);
 */
#include "MODULES/GRAPHICS.H"
/******* "^^^^^^^^^^^^^^^^^^^"
 * #define GRAPHICS_NAME
 * static int	G_GRAPHICS;
 * static int	G_GRAPHICS_NEXT;
 * static void	GRAPHICS_NAMES(WCHAR *, WCHAR *);
 * static void	GRAPHICS_SET(const char *);
 * static void	GRAPHICS_BEFORE(void);
 * static void	GRAPHICS_AFTER(void);
 */
#include "MODULES/SPLASH.H"
/******* "^^^^^^^^^^^^^^^^^"
 * static void	SPLASH_START(const WCHAR *, int);
 * static void	SPLASH_OVER(HWND);
 * static LONG	SPLASH_TIME(void);
 * static LONG	SPLASH_LEFT(void);
 * static void	SPLASH_END(DWORD);
 */
#include "MODULES/UPDATER.H"
/******* "^^^^^^^^^^^^^^^^^^"
 * #define UPDATER_FLAG
 * #define UPDATER_NAME
 * #define UPDATER_VERSION
 * int	UPDATER_AT_START(void);
 * void	UPDATER_CLEAN(int);
 * int	UPDATER_CHECK(char *, size_t);
 */
#include <commctrl.h>
/******* "^^^^^^^^^^^"
 * typedef	SUBCLASSPROC;
 */
#include <wtsapi32.h>
/******* "^^^^^^^^^^^"
 * #define NOTIFY_FOR_THIS_SESSION
 * #define WTS_SESSION_LOCK
 * BOOL	WTSRegisterSessionNotification(HWND, DWORD);
 */
#include "FRONTEND.H"
/******* "^^^^^^^^^^^^"
 * #define FRONTEND_INDEX_HTML
 * #define FRONTEND_STYLE_CSS
 * #define FRONTEND_JS_JS
 * #define FRONTEND_LANG_JS
 * #define FRONTEND_APP_JS
 * #define FRONTEND_TYPES_JS
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ************************ [v] SIZE OF THE PAGE [v] ************************ *\
 * WEBVIEW2 TAKES A PAGE OF 1572834 CHARACTERS AT MOST (2 MB AS BASE64). FOR A
 * BIGGER ONE NOTHING COMES UP AT ALL, SO SUCH AN EXE IS NOT EVEN BUILT:
 * "size of array is negative" HERE MEANS THAT THE PAGE HAS TO GET SMALLER.
\* ************************ [v] SIZE OF THE PAGE [v] ************************ */
#define LOCALMACRO__PAGE_MOST 1572834
#define LOCALMACRO__PAGE_SIZE (\
	sizeof(FRONTEND_INDEX_HTML) + \
	sizeof(FRONTEND_STYLE_CSS) + \
	sizeof(FRONTEND_JS_JS) + \
	sizeof(FRONTEND_LANG_JS) + \
	sizeof(FRONTEND_TYPES_JS) + \
	sizeof(FRONTEND_APP_JS)\
)
typedef char	T_THE_PAGE_IS_TOO_BIG_FOR_WEBVIEW2[
	(LOCALMACRO__PAGE_SIZE <= LOCALMACRO__PAGE_MOST) ? 1 : -1
];
/* ************************ [^] SIZE OF THE PAGE [^] ************************ */

/* **************************** [v] GLOBALS [v] ***************************** */
static struct webview			G_WINDOW;
static int						G_DROP_HOOKED;
static EventRegistrationToken	G_DROP_TOKEN;
static int						G_ALPHA; /* THE PAGE DRAWS THE ROUND FRAME */
static WCHAR					G_OPEN[1024]; /*
	THE PROJECT GIVEN AS AN ARGUMENT: DROPPED ON THE EXE, "OPEN WITH" ...
*/
static int						G_UPDATED; /*
	STARTED BY THE UPDATER, JUST NOW
*/
static int						G_READY; /*
	THE PAGE SAID "win:ready": IT RUNS, SO IT CAN ANSWER
*/
static int						G_MAY_CLOSE; /*
	THE PAGE SAID IT HAS NOTHING UNSAVED
*/
/* **************************** [^] GLOBALS [^] ***************************** */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |               DRAG AND DROP FROM EXPLORER                |  \\//  */
/*   \/   #==========================================================#   \/   */
/*
 * THE PAGE CALLS chrome.webview.postMessageWithAdditionalObjects(
 *   "qp:drop", event.dataTransfer.files) AND WEBVIEW2 HANDS US THE FILES
 *   WITH THEIR REAL PATHS (A .qplan TO OPEN, A DRIVER OR A PICTURE TO PUT
 *   IN THE PROJECT). THE SAME WAY AS USRMNGR: THE THREE INTERFACES CAME
 *   AFTER THE SDK HEADERS IN WEBVIEW\ms.webview2\, SO THEY ARE DECLARED HERE.
 */
static const GUID G_IID_WEB_MESSAGE_ARGS_2 = {
	0X06FC7AB7,
	0XC90C,
	0X4297,
	{0X93, 0X89, 0X33, 0XCA, 0X01, 0XCF, 0X6D, 0X5E}
};
static const GUID G_IID_FILE = {
	0XF2C19559,
	0X6BC1,
	0X4583,
	{0XA7, 0X57, 0X90, 0X02, 0X1B, 0XE9, 0XAF, 0XEC}
};

typedef struct S_WV2_FILE S_WV2_FILE;
typedef struct S_WV2_COLLECTION S_WV2_COLLECTION;
typedef struct S_WV2_MESSAGE_ARGS_2 S_WV2_MESSAGE_ARGS_2;

typedef struct S_WV2_FILE_VTBL
{
	HRESULT	(STDMETHODCALLTYPE *QueryInterface)(S_WV2_FILE *, REFIID, void **);
	ULONG	(STDMETHODCALLTYPE *AddRef)(S_WV2_FILE *);
	ULONG	(STDMETHODCALLTYPE *Release)(S_WV2_FILE *);
	HRESULT	(STDMETHODCALLTYPE *get_Path)(S_WV2_FILE *, LPWSTR *);
}	S_WV2_FILE_VTBL;

struct S_WV2_FILE
{
	const S_WV2_FILE_VTBL	*lpVtbl;
};

typedef struct S_WV2_COLLECTION_VTBL
{
	HRESULT	(STDMETHODCALLTYPE *QueryInterface)(
		S_WV2_COLLECTION *, REFIID, void **
	);
	ULONG	(STDMETHODCALLTYPE *AddRef)(S_WV2_COLLECTION *);
	ULONG	(STDMETHODCALLTYPE *Release)(S_WV2_COLLECTION *);
	HRESULT	(STDMETHODCALLTYPE *get_Count)(S_WV2_COLLECTION *, UINT32 *);
	HRESULT	(STDMETHODCALLTYPE *GetValueAtIndex)(
		S_WV2_COLLECTION *, UINT32, IUnknown **
	);
}	S_WV2_COLLECTION_VTBL;

struct S_WV2_COLLECTION
{
	const S_WV2_COLLECTION_VTBL	*lpVtbl;
};

typedef struct S_WV2_MESSAGE_ARGS_2_VTBL
{
	HRESULT	(STDMETHODCALLTYPE *QueryInterface)(
		S_WV2_MESSAGE_ARGS_2 *, REFIID, void **
	);
	ULONG	(STDMETHODCALLTYPE *AddRef)(S_WV2_MESSAGE_ARGS_2 *);
	ULONG	(STDMETHODCALLTYPE *Release)(S_WV2_MESSAGE_ARGS_2 *);
	HRESULT	(STDMETHODCALLTYPE *get_Source)(S_WV2_MESSAGE_ARGS_2 *, LPWSTR *);
	HRESULT	(STDMETHODCALLTYPE *get_WebMessageAsJson)(
		S_WV2_MESSAGE_ARGS_2 *, LPWSTR *
	);
	HRESULT	(STDMETHODCALLTYPE *TryGetWebMessageAsString)(
		S_WV2_MESSAGE_ARGS_2 *, LPWSTR *
	);
	HRESULT	(STDMETHODCALLTYPE *get_AdditionalObjects)(
		S_WV2_MESSAGE_ARGS_2 *, S_WV2_COLLECTION **
	);
}	S_WV2_MESSAGE_ARGS_2_VTBL;

struct S_WV2_MESSAGE_ARGS_2
{
	const S_WV2_MESSAGE_ARGS_2_VTBL	*lpVtbl;
};

/* THE SESSION FOLDER CHANGED: THE PAGE LOOKS (ON THE UI THREAD) */
static void
	LOCALFUNCTION__EMIT_SESSION(struct webview *WINDOW, void *ARGUMENT)
{
	(void)ARGUMENT;
	webview_emit(WINDOW, "session", "null");
}

/* CALLED ON THE SESSION WATCH'S THREAD (SESSION.H) */
static void
	LOCALFUNCTION__SESSION_CHANGED(void)
{
	webview_dispatch(&G_WINDOW, &LOCALFUNCTION__EMIT_SESSION, NULL);
}

/* AN AI ASKS SOMETHING: THE PAGE GETS IT (ON THE UI THREAD) */
static void
	LOCALFUNCTION__EMIT_AGENT(struct webview *WINDOW, void *ARGUMENT)
{
	webview_emit(WINDOW, "agent", (const char *)ARGUMENT);
	free(ARGUMENT);
}

/* CALLED ON THE THREAD OF AN AI'S PIPE (AGENT.H) */
static void
	LOCALFUNCTION__AGENT_TELL(const char *CALL)
{
	char	*COPY;

	COPY = _strdup(CALL);

	if (COPY != NULL)
		webview_dispatch(&G_WINDOW, &LOCALFUNCTION__EMIT_AGENT, COPY);
}

/* RUNS ON THE UI THREAD AFTER THE EVENT HANDLER HAS RETURNED */
static void
	LOCALFUNCTION__EMIT_DROPPED(struct webview *WINDOW, void *ARGUMENT)
{
	webview_emit(WINDOW, "dropped", (const char *)ARGUMENT);
	free(ARGUMENT);
}

/* THE PATHS OF THE DROPPED FILES AND FOLDERS, AS A JSON ARRAY OF STRINGS */
static char *
	LOCALFUNCTION__DROPPED_PATHS(ICoreWebView2WebMessageReceivedEventArgs *ARGS)
{
	S_WV2_MESSAGE_ARGS_2	*ARGS_2;
	S_WV2_COLLECTION		*LIST;
	IUnknown				*ITEM;
	S_WV2_FILE				*WV2_FILE;
	LPWSTR					PATH;
	UINT32					COUNT;
	UINT32					INDEX;
	S_JSON					JSON;
	char					*TEXT;

	ARGS_2 = NULL;
	LIST = NULL;
	COUNT = 0;
	JSON_INIT(&JSON);
	JSON_ARRAY_BEGIN(&JSON);

	if (
		SUCCEEDED(
			ARGS->lpVtbl->QueryInterface(
				ARGS, &G_IID_WEB_MESSAGE_ARGS_2, (void **)&ARGS_2
			)
		) &&
		SUCCEEDED(ARGS_2->lpVtbl->get_AdditionalObjects(ARGS_2, &LIST)) &&
		(LIST != NULL)
	)
	{
		LIST->lpVtbl->get_Count(LIST, &COUNT);

		for (INDEX = 0; INDEX < COUNT; INDEX++)
		{
			ITEM = NULL;
			WV2_FILE = NULL;
			PATH = NULL;

			if (
				SUCCEEDED(LIST->lpVtbl->GetValueAtIndex(LIST, INDEX, &ITEM)) &&
				(ITEM != NULL) &&
				SUCCEEDED(
					ITEM->lpVtbl->QueryInterface(
						ITEM, &G_IID_FILE, (void **)&WV2_FILE
					)
				) &&
				SUCCEEDED(WV2_FILE->lpVtbl->get_Path(WV2_FILE, &PATH)) &&
				(PATH != NULL)
			)
				JSON_WSTRING(&JSON, PATH);

			if (PATH != NULL)
				CoTaskMemFree(PATH);

			if (WV2_FILE != NULL)
				WV2_FILE->lpVtbl->Release(WV2_FILE);

			if (ITEM != NULL)
				ITEM->lpVtbl->Release(ITEM);
		}
	}

	JSON_ARRAY_END(&JSON);

	if (LIST != NULL)
		LIST->lpVtbl->Release(LIST);

	if (ARGS_2 != NULL)
		ARGS_2->lpVtbl->Release(ARGS_2);

	TEXT = _strdup(JSON_TEXT(&JSON));
	JSON_FREE(&JSON);
	return (TEXT);
}

static HRESULT STDMETHODCALLTYPE
	LOCALFUNCTION__DROP_INVOKE(
		ICoreWebView2WebMessageReceivedEventHandler *SELF,
		ICoreWebView2 *SENDER,
		ICoreWebView2WebMessageReceivedEventArgs *ARGS
	)
{
	LPWSTR	MESSAGE;
	char	*PATHS;

	(void)SELF;
	(void)SENDER;
	MESSAGE = NULL;

	if (
		FAILED(ARGS->lpVtbl->TryGetWebMessageAsString(ARGS, &MESSAGE)) ||
		(MESSAGE == NULL)
	)
		return (S_OK);

	if (wcscmp(MESSAGE, L"qp:drop") == 0)
	{
		PATHS = LOCALFUNCTION__DROPPED_PATHS(ARGS);

		if (PATHS != NULL)
			webview_dispatch(&G_WINDOW, &LOCALFUNCTION__EMIT_DROPPED, PATHS);
	}

	CoTaskMemFree(MESSAGE);
	return (S_OK);
}

static HRESULT STDMETHODCALLTYPE
	LOCALFUNCTION__DROP_QUERY(
		ICoreWebView2WebMessageReceivedEventHandler *SELF,
		REFIID IID,
		void **OBJECT
	)
{
	if (
		iid_eq(IID, &IID_IUnknown) ||
		iid_eq(IID, &IID_ICoreWebView2WebMessageReceivedEventHandler)
	)
	{
		*OBJECT = SELF;
		return (S_OK);
	}

	*OBJECT = NULL;
	return (E_NOINTERFACE);
}

/* ONE STATIC OBJECT THAT LIVES AS LONG AS THE PROGRAM: NO COUNTING NEEDED */
static ULONG STDMETHODCALLTYPE
	LOCALFUNCTION__DROP_REF(ICoreWebView2WebMessageReceivedEventHandler *SELF)
{
	(void)SELF;
	return (1);
}

static ICoreWebView2WebMessageReceivedEventHandlerVtbl G_DROP_VTBL = {
	&LOCALFUNCTION__DROP_QUERY,
	&LOCALFUNCTION__DROP_REF,
	&LOCALFUNCTION__DROP_REF,
	&LOCALFUNCTION__DROP_INVOKE
};

static ICoreWebView2WebMessageReceivedEventHandler G_DROP_HANDLER = {
	&G_DROP_VTBL
};

/* CALLED FROM THE MESSAGE LOOP UNTIL THE BROWSER EXISTS, THEN ONCE MORE */
static void
	LOCALFUNCTION__HOOK_DROP(void)
{
	webview2	*EDGE;

	if (G_DROP_HOOKED || (webview_backend(&G_WINDOW) != 1))
		return ;

	EDGE = G_WINDOW.priv.webview2;

	if ((EDGE == NULL) || (EDGE->webview == NULL))
		return ;

	if (
		SUCCEEDED(
			EDGE->webview->lpVtbl->add_WebMessageReceived(
				EDGE->webview, &G_DROP_HANDLER, &G_DROP_TOKEN
			)
		)
	)
		G_DROP_HOOKED = 1;
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |               DRAG AND DROP FROM EXPLORER                |  //\\  */
/* '""""' #==========================================================# '""""' */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                  BINDINGS FOR THE PAGE                   |  \\//  */
/*   \/   #==========================================================#   \/   */
typedef struct S_CALL
{
	struct webview	*WINDOW;
	char			*SEQ;
	char			*REQUEST;
}	S_CALL;

/*
 * EACH CALL GETS ITS OWN THREAD: OPENING A PROJECT (HALF A SECOND OF PBKDF2)
 * OR ADDING A BIG DRIVER NEVER FREEZES THE WINDOW. PROJECT.H KEEPS THEM IN
 * ORDER WITH ITS OWN LOCK.
 */
static DWORD WINAPI
	LOCALFUNCTION__CALL_THREAD(LPVOID PARAMETER)
{
	S_CALL	*CALL;
	char	*ANSWER;

	CALL = (S_CALL *)PARAMETER;
	ANSWER = COMMAND_RUN(CALL->REQUEST);
	webview_return(
		CALL->WINDOW,
		CALL->SEQ,
		0,
		TEXT_OR(ANSWER, "{\"ok\":false,\"error\":\"Out of memory\"}")
	);

	if (ANSWER != NULL)
		CRYPTO_WIPE(ANSWER, strlen(ANSWER));

	free(ANSWER);
	CRYPTO_WIPE(CALL->REQUEST, strlen(CALL->REQUEST));
	free(CALL->SEQ);
	free(CALL->REQUEST);
	free(CALL);
	return (0);
}

/* qp.call(command, args) -> Promise OF {ok, code, error, data} */
static void
	LOCALFUNCTION__BIND_CALL(
		struct webview *WINDOW,
		const char *SEQ,
		const char *ARGUMENTS,
		void *USERDATA
	)
{
	wv_value	*LIST;
	char		*ARGS_TEXT;
	S_JSON		REQUEST;
	S_CALL		*CALL;
	HANDLE		THREAD;

	(void)USERDATA;
	LIST = wv_parse(ARGUMENTS);
	ARGS_TEXT = wv_json(wv_at(LIST, 1));
	JSON_INIT(&REQUEST);
	JSON_OBJECT_BEGIN(&REQUEST);
	JSON_KEY(&REQUEST, "cmd");
	JSON_STRING(&REQUEST, TEXT_OR(wv_string(wv_at(LIST, 0)), ""));
	JSON_KEY(&REQUEST, "args");

	if ((ARGS_TEXT != NULL) && (ARGS_TEXT[0] == '{'))
		JSON_RAW(&REQUEST, ARGS_TEXT);
	else
		JSON_RAW(&REQUEST, "{}");

	JSON_OBJECT_END(&REQUEST);

	if (ARGS_TEXT != NULL)
		CRYPTO_WIPE(ARGS_TEXT, strlen(ARGS_TEXT));

	free(ARGS_TEXT);
	wv_free(LIST);
	CALL = (S_CALL *)malloc(sizeof(S_CALL));

	if ((CALL == NULL) || REQUEST.FAILED)
	{
		free(CALL);
		JSON_FREE(&REQUEST);
		webview_return(
			WINDOW,
			SEQ,
			0,
			"{\"ok\":false,\"error\":\"Out of memory\"}"
		);
		return ;
	}

	CALL->WINDOW = WINDOW;
	CALL->SEQ = _strdup(SEQ);
	CALL->REQUEST = _strdup(JSON_TEXT(&REQUEST));
	CRYPTO_WIPE(REQUEST.DATA, REQUEST.LENGTH);
	JSON_FREE(&REQUEST);
	THREAD = CreateThread(NULL, 0, &LOCALFUNCTION__CALL_THREAD, CALL, 0, NULL);

	if (THREAD == NULL)
	{
		LOCALFUNCTION__CALL_THREAD(CALL);
		return ;
	}

	CloseHandle(THREAD);
}

/* 1 = THERE IS GLASS BEHIND THE FRAME */
static int
	LOCALFUNCTION__GLASS_ON(void)
{
	if (!G_ALPHA)
		return (webview_glass_blocked() == NULL);

	return (
		G_SETTINGS.GLASS &&
		(strncmp(webview_compositor_glass_status(), "on:", 3) == 0)
	);
}

/*
 * {"glass", "alpha", "updated", "version", "settings", "gpu", "page",
 * "maximized", "full", "computer", "user", "pid", "open"}
 */
static char *
	LOCALFUNCTION__STATE_JSON(void)
{
	WCHAR	NAME[256];
	DWORD	SIZE;
	S_JSON	JSON;
	char	*TEXT;

	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "glass");
	JSON_BOOL(&JSON, LOCALFUNCTION__GLASS_ON());
	JSON_KEY(&JSON, "alpha");
	JSON_BOOL(&JSON, G_ALPHA);
	JSON_KEY(&JSON, "updated");

	if (G_UPDATED)
		JSON_STRING(&JSON, UPDATER_NAME " " UPDATER_VERSION);
	else
		JSON_NULL(&JSON);

	JSON_KEY(&JSON, "version");
	JSON_STRING(&JSON, UPDATER_VERSION);
	JSON_KEY(&JSON, "settings");
	SETTINGS_JSON(&JSON);
	JSON_KEY(&JSON, "gpu");
	JSON_INT(&JSON, G_GRAPHICS_NEXT);
	JSON_KEY(&JSON, "page");
	SETTINGS_PAGE_JSON(&JSON);
	JSON_KEY(&JSON, "maximized");
	JSON_BOOL(&JSON, IsZoomed(G_WINDOW.priv.hwnd) || G_WINDOW_FULL.ON);
	JSON_KEY(&JSON, "full");
	JSON_BOOL(&JSON, G_WINDOW_FULL.ON);
	SIZE = 256;
	JSON_KEY(&JSON, "computer");

	if (GetComputerNameW(NAME, &SIZE))
		JSON_WSTRING(&JSON, NAME);
	else
		JSON_STRING(&JSON, "");

	SIZE = 256;
	JSON_KEY(&JSON, "user");

	if (GetUserNameW(NAME, &SIZE))
		JSON_WSTRING(&JSON, NAME);
	else
		JSON_STRING(&JSON, "");

	JSON_KEY(&JSON, "pid");
	JSON_INT(&JSON, (long long)GetCurrentProcessId());

	/* THE PAGE OPENS IT WHEN IT STARTS */
	JSON_KEY(&JSON, "open");
	JSON_WSTRING(&JSON, G_OPEN);
	JSON_OBJECT_END(&JSON);
	TEXT = _strdup(JSON_TEXT(&JSON));
	JSON_FREE(&JSON);
	return (TEXT);
}

static void
	LOCALFUNCTION__BIND_STATE(
		struct webview *WINDOW,
		const char *SEQ,
		const char *ARGUMENTS,
		void *USERDATA
	)
{
	char	*STATE;

	(void)ARGUMENTS;
	(void)USERDATA;
	STATE = LOCALFUNCTION__STATE_JSON();
	webview_return(WINDOW, SEQ, 0, TEXT_OR(STATE, "null"));
	free(STATE);
}

/* WORK THAT SHOWS A DIALOG WAITS UNTIL THE WEBVIEW2 EVENT HAS RETURNED */
typedef struct S_DEFERRED
{
	char	*SEQ;
	char	*ARGUMENTS;
}	S_DEFERRED;

static S_DEFERRED *
	LOCALFUNCTION__DEFER(const char *SEQ, const char *ARGUMENTS)
{
	S_DEFERRED	*DEFERRED;

	DEFERRED = (S_DEFERRED *)malloc(sizeof(S_DEFERRED));

	if (DEFERRED != NULL)
	{
		DEFERRED->SEQ = _strdup(SEQ);
		DEFERRED->ARGUMENTS = _strdup(TEXT_OR(ARGUMENTS, "[]"));
	}

	return (DEFERRED);
}

static void
	LOCALFUNCTION__DEFERRED_FREE(S_DEFERRED *DEFERRED)
{
	free(DEFERRED->SEQ);
	free(DEFERRED->ARGUMENTS);
	free(DEFERRED);
}

static void
	LOCALFUNCTION__RUN_BROWSE(struct webview *WINDOW, void *ARGUMENT)
{
	S_DEFERRED	*DEFERRED;
	wv_value	*LIST;
	const char	*KIND;
	const char	*TITLE;
	char		RESULT[4096];
	int			FLAGS;
	int			TYPE;
	S_JSON		JSON;

	DEFERRED = (S_DEFERRED *)ARGUMENT;
	LIST = wv_parse(DEFERRED->ARGUMENTS);
	KIND = wv_string(wv_at(LIST, 0));
	TITLE = wv_string(wv_at(LIST, 1));
	RESULT[0] = '\0';
	FLAGS = WEBVIEW_DIALOG_FLAG_FILE;
	TYPE = WEBVIEW_DIALOG_TYPE_OPEN;

	if ((KIND != NULL) && (strcmp(KIND, "folder") == 0))
		FLAGS = WEBVIEW_DIALOG_FLAG_DIRECTORY;
	else if ((KIND != NULL) && (strcmp(KIND, "save") == 0))
		TYPE = WEBVIEW_DIALOG_TYPE_SAVE;

	/* SAVING: THE SECOND ARGUMENT IS THE FILE NAME IT STARTS WITH, NOT A TITLE */
	if (TYPE == WEBVIEW_DIALOG_TYPE_SAVE)
		webview_dialog(WINDOW, TYPE, FLAGS, NULL, TITLE, RESULT, sizeof(RESULT));
	else
		webview_dialog(WINDOW, TYPE, FLAGS, TITLE, NULL, RESULT, sizeof(RESULT));
	JSON_INIT(&JSON);

	if (RESULT[0] != '\0')
		JSON_STRING(&JSON, RESULT);
	else
		JSON_NULL(&JSON);

	webview_return(WINDOW, DEFERRED->SEQ, 0, JSON_TEXT(&JSON));
	JSON_FREE(&JSON);
	wv_free(LIST);
	LOCALFUNCTION__DEFERRED_FREE(DEFERRED);
}

/* qp.browse("open" | "folder" | "save", title) -> A PATH, OR null */
static void
	LOCALFUNCTION__BIND_BROWSE(
		struct webview *WINDOW,
		const char *SEQ,
		const char *ARGUMENTS,
		void *USERDATA
	)
{
	S_DEFERRED	*DEFERRED;

	(void)USERDATA;
	DEFERRED = LOCALFUNCTION__DEFER(SEQ, ARGUMENTS);

	if (DEFERRED == NULL)
	{
		webview_return(WINDOW, SEQ, 0, "null");
		return ;
	}

	webview_dispatch(WINDOW, &LOCALFUNCTION__RUN_BROWSE, DEFERRED);
}

/*
 * qp.pdf(path, title): THE PAGE AS IT PRINTS (@media print) INTO A PDF, ON A4.
 * WEBVIEW2 WRITES THE FILE AND CALLS US BACK; ONE AT A TIME. PrintToPdf CAME
 * WITH ICoreWebView2_7, THE PAPER SIZE WITH ICoreWebView2Environment6.
 */
static char						*G_PDF_SEQ; /*
	THE CALL THAT WAITS FOR ITS PDF, OR NULL
*/

static void
	LOCALFUNCTION__PDF_ANSWER(const char *CODE, const char *TEXT)
{
	char	*ANSWER;

	if (CODE == NULL)
		ANSWER = ANSWER_OK_RAW("true");
	else
		ANSWER = ANSWER_FAIL(CODE, TEXT);

	webview_return(&G_WINDOW, G_PDF_SEQ, 0, TEXT_OR(ANSWER, "null"));
	free(ANSWER);
	free(G_PDF_SEQ);
	G_PDF_SEQ = NULL;
}

static HRESULT STDMETHODCALLTYPE
	LOCALFUNCTION__PDF_INVOKE(
		ICoreWebView2PrintToPdfCompletedHandler *SELF,
		HRESULT RESULT,
		BOOL DONE
	)
{
	(void)SELF;

	if (G_PDF_SEQ == NULL)
		return (S_OK);

	if (SUCCEEDED(RESULT) && DONE)
		LOCALFUNCTION__PDF_ANSWER(NULL, NULL);
	else
		LOCALFUNCTION__PDF_ANSWER(
			"write",
			"The PDF could not be written. Is it open in another program?"
		);

	return (S_OK);
}

static HRESULT STDMETHODCALLTYPE
	LOCALFUNCTION__PDF_QUERY(
		ICoreWebView2PrintToPdfCompletedHandler *SELF,
		REFIID IID,
		void **OBJECT
	)
{
	if (
		iid_eq(IID, &IID_IUnknown) ||
		iid_eq(IID, &IID_ICoreWebView2PrintToPdfCompletedHandler)
	)
	{
		*OBJECT = SELF;
		return (S_OK);
	}

	*OBJECT = NULL;
	return (E_NOINTERFACE);
}

/* ONE STATIC OBJECT, AS THE DROP HANDLER */
static ULONG STDMETHODCALLTYPE
	LOCALFUNCTION__PDF_REF(ICoreWebView2PrintToPdfCompletedHandler *SELF)
{
	(void)SELF;
	return (1);
}

static ICoreWebView2PrintToPdfCompletedHandlerVtbl G_PDF_VTBL = {
	&LOCALFUNCTION__PDF_QUERY,
	&LOCALFUNCTION__PDF_REF,
	&LOCALFUNCTION__PDF_REF,
	&LOCALFUNCTION__PDF_INVOKE
};

static ICoreWebView2PrintToPdfCompletedHandler G_PDF_HANDLER = {
	&G_PDF_VTBL
};

/* A4, MARGINS, THE COLOURS, AND "TITLE ... PAGE 1/3" ON EACH PAGE; OR NULL */
static ICoreWebView2PrintSettings *
	LOCALFUNCTION__PDF_SETTINGS(ICoreWebView2 *VIEW, const WCHAR *TITLE)
{
	ICoreWebView2_2				*VIEW_2;
	ICoreWebView2Environment	*PLACE;
	ICoreWebView2Environment6	*PLACE_6;
	ICoreWebView2PrintSettings	*PRINT;

	VIEW_2 = NULL;
	PLACE = NULL;
	PLACE_6 = NULL;
	PRINT = NULL;

	if (
		SUCCEEDED(
			VIEW->lpVtbl->QueryInterface(
				VIEW, &IID_ICoreWebView2_2, (void **)&VIEW_2
			)
		) &&
		SUCCEEDED(VIEW_2->lpVtbl->get_Environment(VIEW_2, &PLACE)) &&
		SUCCEEDED(
			PLACE->lpVtbl->QueryInterface(
				PLACE, &IID_ICoreWebView2Environment6, (void **)&PLACE_6
			)
		) &&
		SUCCEEDED(PLACE_6->lpVtbl->CreatePrintSettings(PLACE_6, &PRINT)) &&
		(PRINT != NULL)
	)
	{
		/* INCHES */
		PRINT->lpVtbl->put_PageWidth(PRINT, 8.27);
		PRINT->lpVtbl->put_PageHeight(PRINT, 11.69);
		PRINT->lpVtbl->put_MarginTop(PRINT, 0.7);
		PRINT->lpVtbl->put_MarginBottom(PRINT, 0.7);
		PRINT->lpVtbl->put_MarginLeft(PRINT, 0.7);
		PRINT->lpVtbl->put_MarginRight(PRINT, 0.7);
		PRINT->lpVtbl->put_ShouldPrintBackgrounds(PRINT, TRUE);
		PRINT->lpVtbl->put_ShouldPrintHeaderAndFooter(PRINT, TRUE);
		PRINT->lpVtbl->put_HeaderTitle(PRINT, TITLE);
		PRINT->lpVtbl->put_FooterUri(PRINT, L"");
	}

	if (PLACE_6 != NULL)
		PLACE_6->lpVtbl->Release(PLACE_6);

	if (PLACE != NULL)
		PLACE->lpVtbl->Release(PLACE);

	if (VIEW_2 != NULL)
		VIEW_2->lpVtbl->Release(VIEW_2);

	return (PRINT);
}

static void
	LOCALFUNCTION__BIND_PDF(
		struct webview *WINDOW,
		const char *SEQ,
		const char *ARGUMENTS,
		void *USERDATA
	)
{
	ICoreWebView2PrintSettings	*PRINT;
	ICoreWebView2_7				*VIEW_7;
	webview2					*EDGE;
	wv_value					*LIST;
	WCHAR						*PATH;
	WCHAR						*TITLE;
	HRESULT						RESULT;

	(void)USERDATA;

	if (G_PDF_SEQ != NULL)
	{
		webview_return(WINDOW, SEQ, 0, "{\"ok\":false,\"code\":\"busy\"}");
		return ;
	}

	G_PDF_SEQ = _strdup(SEQ);
	EDGE = WINDOW->priv.webview2;
	LIST = wv_parse(ARGUMENTS);
	PATH = UTF8_TO_WIDE(wv_string(wv_at(LIST, 0)));
	TITLE = UTF8_TO_WIDE(wv_string(wv_at(LIST, 1)));
	wv_free(LIST);
	VIEW_7 = NULL;

	if ((PATH == NULL) || !LOCALFUNCTION__ENDS_WITH(PATH, L".pdf"))
		LOCALFUNCTION__PDF_ANSWER("args", "Only .pdf");
	else if (
		(EDGE == NULL) ||
		(EDGE->webview == NULL) ||
		FAILED(
			EDGE->webview->lpVtbl->QueryInterface(
				EDGE->webview, &IID_ICoreWebView2_7, (void **)&VIEW_7
			)
		)
	)
		LOCALFUNCTION__PDF_ANSWER(
			"old",
			"Making a PDF needs a newer Microsoft Edge WebView2 Runtime"
		);
	else
	{
		PRINT = LOCALFUNCTION__PDF_SETTINGS(
			EDGE->webview,
			WTEXT_OR(TITLE, L"Quantum Plan")
		);
		RESULT = VIEW_7->lpVtbl->PrintToPdf(
			VIEW_7,
			PATH,
			PRINT,
			&G_PDF_HANDLER
		);

		if (PRINT != NULL)
			PRINT->lpVtbl->Release(PRINT);

		VIEW_7->lpVtbl->Release(VIEW_7);

		if (FAILED(RESULT) && (G_PDF_SEQ != NULL))
			LOCALFUNCTION__PDF_ANSWER("write", "The PDF could not be made");
	}

	free(PATH);
	free(TITLE);
}

/*
 * THE GLASS FOLLOWS ITS SETTING (ONLY WHEN THE PAGE DRAWS THE FRAME). IT IS
 * STARTED IN ANY CASE, BEFORE THE PAGE IS THERE: STARTED LATER IT STAYS UNSEEN
 * BEHIND IT. OFF ONLY HIDES ITS PANES, AND THE PAGE SAYS WHERE THEY GO WHEN IT
 * IS ON AGAIN ("win:glass:").
 */
static void
	LOCALFUNCTION__APPLY_GLASS(struct webview *WINDOW)
{
	if (!G_ALPHA)
		return ;

	webview_compositor_glass_set(WINDOW, 24.0f, 1.2f, 0.85f);
	webview_compositor_glass_start(WINDOW, WEBVIEW_CGLASS_BACKDROP);

	if (!G_SETTINGS.GLASS)
		webview_compositor_glass_rects(WINDOW, "");
}

/* qp.setting(name, value) -> THE NEW STATE */
static void
	LOCALFUNCTION__BIND_SETTING(
		struct webview *WINDOW,
		const char *SEQ,
		const char *ARGUMENTS,
		void *USERDATA
	)
{
	wv_value	*LIST;
	const char	*NAME;
	const char	*VALUE;
	char		*STATE;

	(void)USERDATA;
	LIST = wv_parse(ARGUMENTS);
	NAME = TEXT_OR(wv_string(wv_at(LIST, 0)), "");
	VALUE = TEXT_OR(wv_string(wv_at(LIST, 1)), "");

	if (strcmp(NAME, "gpu") == 0)
		GRAPHICS_SET(VALUE);
	else if (SETTINGS_SET(NAME, VALUE) && (strcmp(NAME, "glass") == 0))
		LOCALFUNCTION__APPLY_GLASS(WINDOW);

	wv_free(LIST);
	STATE = LOCALFUNCTION__STATE_JSON();
	webview_return(WINDOW, SEQ, 0, TEXT_OR(STATE, "null"));
	free(STATE);
}

/* THE CARDS ARE LOOKED UP IN THE BACKGROUND: A SLEEPING ONE MAY TAKE A WHILE */
static DWORD WINAPI
	LOCALFUNCTION__GRAPHICS_THREAD(LPVOID PARAMETER)
{
	S_DEFERRED	*DEFERRED;
	S_JSON		JSON;
	WCHAR		SAVING[GRAPHICS_NAME];
	WCHAR		FAST[GRAPHICS_NAME];

	DEFERRED = (S_DEFERRED *)PARAMETER;
	GRAPHICS_NAMES(SAVING, FAST);
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "saving");
	JSON_WSTRING(&JSON, SAVING);
	JSON_KEY(&JSON, "fast");
	JSON_WSTRING(&JSON, FAST);
	JSON_KEY(&JSON, "running");
	JSON_INT(&JSON, G_GRAPHICS);
	JSON_OBJECT_END(&JSON);
	webview_return(&G_WINDOW, DEFERRED->SEQ, 0, JSON_TEXT(&JSON));
	JSON_FREE(&JSON);
	LOCALFUNCTION__DEFERRED_FREE(DEFERRED);
	return (0);
}

/* qp.graphics() -> {"saving": NAME, "fast": NAME, "running": 0, 1 OR 2} */
static void
	LOCALFUNCTION__BIND_GRAPHICS(
		struct webview *WINDOW,
		const char *SEQ,
		const char *ARGUMENTS,
		void *USERDATA
	)
{
	S_DEFERRED	*DEFERRED;
	HANDLE		THREAD;

	(void)USERDATA;
	DEFERRED = LOCALFUNCTION__DEFER(SEQ, ARGUMENTS);

	if (DEFERRED == NULL)
	{
		webview_return(WINDOW, SEQ, 0, "null");
		return ;
	}

	THREAD = CreateThread(
		NULL,
		0,
		&LOCALFUNCTION__GRAPHICS_THREAD,
		DEFERRED,
		0,
		NULL
	);

	if (THREAD == NULL)
	{
		LOCALFUNCTION__GRAPHICS_THREAD(DEFERRED);
		return ;
	}

	CloseHandle(THREAD);
}

/* ASKS GITHUB IN THE BACKGROUND; THE WINDOW KEEPS WORKING */
static DWORD WINAPI
	LOCALFUNCTION__CHECK_THREAD(LPVOID PARAMETER)
{
	S_DEFERRED	*DEFERRED;
	S_JSON		JSON;
	char		TAG[64];
	int			RESULT;

	DEFERRED = (S_DEFERRED *)PARAMETER;
	RESULT = UPDATER_CHECK(TAG, sizeof(TAG));
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "result");
	JSON_INT(&JSON, RESULT);
	JSON_KEY(&JSON, "tag");
	JSON_STRING(&JSON, TAG);
	JSON_OBJECT_END(&JSON);
	webview_return(&G_WINDOW, DEFERRED->SEQ, 0, JSON_TEXT(&JSON));
	JSON_FREE(&JSON);
	LOCALFUNCTION__DEFERRED_FREE(DEFERRED);
	return (0);
}

/* qp.update_check() -> {result: 0 | 1 | 2, tag} (SEE UPDATER_CHECK) */
static void
	LOCALFUNCTION__BIND_UPDATE_CHECK(
		struct webview *WINDOW,
		const char *SEQ,
		const char *ARGUMENTS,
		void *USERDATA
	)
{
	S_DEFERRED	*DEFERRED;
	HANDLE		THREAD;

	(void)USERDATA;
	DEFERRED = LOCALFUNCTION__DEFER(SEQ, ARGUMENTS);

	if (DEFERRED == NULL)
	{
		webview_return(WINDOW, SEQ, 0, "{\"result\":0,\"tag\":\"\"}");
		return ;
	}

	THREAD =
		CreateThread(NULL, 0, &LOCALFUNCTION__CHECK_THREAD, DEFERRED, 0, NULL);

	if (THREAD == NULL)
	{
		LOCALFUNCTION__CHECK_THREAD(DEFERRED);
		return ;
	}

	CloseHandle(THREAD);
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                  BINDINGS FOR THE PAGE                   |  //\\  */
/* '""""' #==========================================================# '""""' */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                   THE FRAMELESS WINDOW                   |  \\//  */
/*   \/   #==========================================================#   \/   */
#define LOCALMACRO__GITHUB L"https://github.com/Maximum-Tension/QUANTUM_PLAN"
#define LOCALMACRO__HELP L"mailto:help@maximum-tension.com"
#define LOCALMACRO__MIN_WIDTH 1000
#define LOCALMACRO__MIN_HEIGHT 640
#define LOCALMACRO__REVEAL 0X5150 /* THE TIMER THAT SHOWS IT ANYWAY */
#define LOCALMACRO__REVEAL_MS 15000 /* A PAGE THAT NEVER SAID IT IS READY */

/*
 * "Check for updates" FOUND ONE: THIS EXE STARTS AGAIN, AND THE NEW ONE
 * UPDATES AT ITS START, THE ONLY TIME THE UPDATER EVER INSTALLS ANYTHING
 */
static void
	LOCALFUNCTION__RESTART(struct webview *WINDOW)
{
	STARTUPINFOW		START;
	PROCESS_INFORMATION	PROCESS;
	WCHAR				EXE[MAX_PATH];
	WCHAR				LINE[MAX_PATH + 4];

	if (GetModuleFileNameW(NULL, EXE, MAX_PATH) == 0)
		return ;

	swprintf(LINE, MAX_PATH + 4, L"\"%ls\"", EXE);
	memset(&START, 0, sizeof(START));
	START.cb = sizeof(START);

	if (
		!CreateProcessW(
			EXE, LINE, NULL, NULL, FALSE, 0, NULL, NULL, &START, &PROCESS
		)
	)
		return ;

	CloseHandle(PROCESS.hThread);
	CloseHandle(PROCESS.hProcess);
	WINDOW_CLOAK(WINDOW->priv.hwnd, 1);
	G_MAY_CLOSE = 1;
	webview_terminate(WINDOW);
}

/* F12 IS OFF IN A RELEASE BUILD: THE SETTINGS TAB TURNS IT ON AND OPENS IT */
static void
	LOCALFUNCTION__DEVTOOLS(struct webview *WINDOW)
{
	webview2				*EDGE;
	ICoreWebView2Settings	*SETTINGS;

	EDGE = WINDOW->priv.webview2;

	if (
		(webview_backend(WINDOW) != 1) ||
		(EDGE == NULL) ||
		(EDGE->webview == NULL)
	)
		return ;

	if (FAILED(EDGE->webview->lpVtbl->get_Settings(EDGE->webview, &SETTINGS)))
		SETTINGS = NULL;

	if (SETTINGS != NULL)
	{
		SETTINGS->lpVtbl->put_AreDevToolsEnabled(SETTINGS, TRUE);
		SETTINGS->lpVtbl->Release(SETTINGS);
	}

	EDGE->webview->lpVtbl->OpenDevToolsWindow(EDGE->webview);
}

/*
 * "win:private:1": THE WINDOW IS LEFT OUT OF EVERY SCREEN CAPTURE (INWAY,
 * SCREENSHOTS, RECORDINGS) WHILE A PASSWORD IS ON IT. THE PERSON SITTING
 * THERE STILL SEES IT. WINDOWS 10 2004 AND NEWER; OLDER ONES BLACK IT OUT.
 */
typedef BOOL (WINAPI *T_DISPLAY_AFFINITY)(HWND, DWORD);

static void
	LOCALFUNCTION__PRIVATE(HWND WINDOW, int ON)
{
	T_DISPLAY_AFFINITY	SET;

	SET = (T_DISPLAY_AFFINITY)(void *)GetProcAddress(
		GetModuleHandleW(L"user32.dll"),
		"SetWindowDisplayAffinity"
	);

	if (SET == NULL)
		return ;

	if (!ON)
		SET(WINDOW, 0X00);
	else if (!SET(WINDOW, 0X11)) /* WDA_EXCLUDEFROMCAPTURE */
		SET(WINDOW, 0X01); /* WDA_MONITOR */
}

static void
	LOCALFUNCTION__APP_COMMAND(struct webview *WINDOW, const char *WHAT)
{
	if (strcmp(WHAT, "restart") == 0)
		LOCALFUNCTION__RESTART(WINDOW);
	else if (strcmp(WHAT, "devtools") == 0)
		LOCALFUNCTION__DEVTOOLS(WINDOW);
	else if (strcmp(WHAT, "github") == 0)
		ShellExecuteW(
			NULL,
			L"open",
			LOCALMACRO__GITHUB,
			NULL,
			NULL,
			SW_SHOWNORMAL
		);
	else if (strcmp(WHAT, "help") == 0)
		ShellExecuteW(
			NULL,
			L"open",
			LOCALMACRO__HELP,
			NULL,
			NULL,
			SW_SHOWNORMAL
		);
}

/*
 * SetWindowSubclass AND DefSubclassProc BY THEIR NUMBERS (410, 413), AS
 * USRMNGR DOES IT
 */
typedef BOOL (WINAPI *T_SUBCLASS)(HWND, SUBCLASSPROC, UINT_PTR, DWORD_PTR);
typedef LRESULT (WINAPI *T_DEF_SUBCLASS)(HWND, UINT, WPARAM, LPARAM);

static T_DEF_SUBCLASS	G_DEF_SUBCLASS;

static void
	LOCALFUNCTION__SUBCLASS(HWND WINDOW, SUBCLASSPROC PROCEDURE)
{
	HMODULE		COMCTL;
	T_SUBCLASS	SUBCLASS;

	COMCTL = GetModuleHandleW(L"comctl32.dll");

	if (COMCTL == NULL)
		COMCTL = LoadLibraryW(L"comctl32.dll");

	if (COMCTL == NULL)
		return ;

	SUBCLASS = (T_SUBCLASS)(void *)GetProcAddress(COMCTL, (LPCSTR)410);
	G_DEF_SUBCLASS =
		(T_DEF_SUBCLASS)(void *)GetProcAddress(COMCTL, (LPCSTR)413);

	if ((SUBCLASS != NULL) && (G_DEF_SUBCLASS != NULL))
		SUBCLASS(WINDOW, PROCEDURE, 1, 0);
}

/*
 * THE PAGE IS DRAWN ("win:ready"): THE WINDOW IS SEEN FROM NOW ON. THE PAGE
 * STARTS WITH THE SPLASH'S OWN PICTURE, AT ITS TIME, SO THE SPLASH CAN GO. A
 * PAGE THAT IS FASTER THAN THE SPLASH WAITS UNTIL THAT PICTURE IS WHOLE.
 */
static void
	LOCALFUNCTION__REVEAL(HWND WINDOW)
{
	static int	DONE;
	S_JSON		JSON;
	LONG		LEFT;

	if (DONE)
		return ;

	LEFT = SPLASH_LEFT();

	if (LEFT > 0)
	{
		SetTimer(WINDOW, LOCALMACRO__REVEAL, (UINT)LEFT, NULL);
		return ;
	}

	DONE = 1;
	KillTimer(WINDOW, LOCALMACRO__REVEAL);
	SPLASH_OVER(WINDOW);
	WINDOW_CLOAK(WINDOW, 0);
	SetForegroundWindow(WINDOW);
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "time");
	JSON_INT(&JSON, SPLASH_TIME());
	JSON_OBJECT_END(&JSON);
	webview_emit(&G_WINDOW, "shown", JSON_TEXT(&JSON));
	JSON_FREE(&JSON);
	SPLASH_END(120);
}

/*
 * THE WINDOW'S OWN MESSAGES, BEFORE THE LIBRARY'S:
 * - CLOSING (ALT+F4, THE TASKBAR) ASKS THE PAGE FIRST: IT MAY HAVE CHANGES
 *   THAT ARE NOT SAVED. THE PAGE ANSWERS "win:close" WHEN IT IS READY.
 * - WIN+L TELLS THE PAGE TO LOCK THE PROJECT (IT SAVES, CLOSES, FORGETS).
 * - A USB STICK PULLED OUT: THE PAGE LOOKS IF IT WAS THE VAULT'S.
 * - ITS PLACE AND SIZE ARE KEPT, AND IT NEVER GETS SMALLER THAN THE PAGE.
 * - MAXIMIZED IT STOPS AT THE TASKBAR (WINDOW.H), AND THE PAGE HEARS OF IT
 *   ALSO WHEN IT WAS NOT ITS BUTTON (WIN+UP, A SCREEN THAT WENT ...).
 */
static LRESULT CALLBACK
	LOCALFUNCTION__WINDOW_HOOK(
		HWND WINDOW,
		UINT MESSAGE,
		WPARAM WP,
		LPARAM LP,
		UINT_PTR ID,
		DWORD_PTR DATA
	)
{
	static int	DRAGGING;
	static int	WAS_ZOOMED;
	LRESULT		RESULT;
	MINMAXINFO	*INFO;
	char		*STATE;
	int			DPI;

	(void)ID;
	(void)DATA;

	/* A PAGE THAT NEVER CAME UP CAN'T ANSWER: THE WINDOW JUST CLOSES */
	if ((MESSAGE == WM_CLOSE) && !G_MAY_CLOSE && G_READY)
	{
		webview_emit(&G_WINDOW, "close_request", "null");
		return (0);
	}

	if ((MESSAGE == WM_TIMER) && (WP == LOCALMACRO__REVEAL))
	{
		LOCALFUNCTION__REVEAL(WINDOW);
		return (0);
	}

	if ((MESSAGE == WM_WTSSESSION_CHANGE) && (WP == WTS_SESSION_LOCK))
		webview_emit(&G_WINDOW, "session_lock", "null");

	/* A DEVICE CAME OR WENT: MAYBE THE USB KEY THAT OPENED THE VAULT */
	if (
		(MESSAGE == WM_DEVICECHANGE) &&
		((WP == 0X0007) || (WP == 0X8000) || (WP == 0X8004))
	)
		webview_emit(&G_WINDOW, "devices", "null");

	/* THE WHOLE SCREEN (F11) IS NOT ITS PLACE: THE ONE BEFORE IS KEPT */
	if ((MESSAGE == WM_DESTROY) && !G_WINDOW_FULL.ON)
		SETTINGS_WINDOW_SAVE(WINDOW);

	RESULT = G_DEF_SUBCLASS(WINDOW, MESSAGE, WP, LP);

	if (MESSAGE == WM_ENTERSIZEMOVE)
		DRAGGING = 1;
	else if (MESSAGE == WM_EXITSIZEMOVE)
	{
		DRAGGING = 0;

		if (!G_WINDOW_FULL.ON)
			SETTINGS_WINDOW_SAVE(WINDOW);
	}
	else if (
		(MESSAGE == WM_SIZE) &&
		!DRAGGING &&
		!G_WINDOW_FULL.ON &&
		((WP == SIZE_MAXIMIZED) || (WP == SIZE_RESTORED))
	)
		SETTINGS_WINDOW_SAVE(WINDOW);

	if (
		((MESSAGE == WM_SIZE) && (WP == SIZE_MAXIMIZED)) ||
		(MESSAGE == WM_DISPLAYCHANGE) ||
		((MESSAGE == WM_SETTINGCHANGE) && (WP == SPI_SETWORKAREA))
	)
		WINDOW_FIT(WINDOW);

	if (
		(MESSAGE == WM_SIZE) &&
		(WP != SIZE_MINIMIZED) &&
		((IsZoomed(WINDOW) != 0) != WAS_ZOOMED)
	)
	{
		WAS_ZOOMED = !WAS_ZOOMED;
		STATE = LOCALFUNCTION__STATE_JSON();

		if (STATE != NULL)
			webview_emit(&G_WINDOW, "state", STATE);

		free(STATE);
	}

	if (MESSAGE == WM_GETMINMAXINFO)
	{
		INFO = (MINMAXINFO *)LP;
		DPI = (int)webview_window_dpi(WINDOW);
		INFO->ptMinTrackSize.x = MulDiv(LOCALMACRO__MIN_WIDTH, DPI, 96);
		INFO->ptMinTrackSize.y = MulDiv(LOCALMACRO__MIN_HEIGHT, DPI, 96);
		WINDOW_MINMAX(WINDOW, INFO);
	}
	else if (MESSAGE == WM_WINDOWPOSCHANGING)
		WINDOW_HOLD(WINDOW, (WINDOWPOS *)LP);

	return (RESULT);
}

/* THE PAGE'S TITLE BAR HANDS THE MOUSE TO WINDOWS' OWN MOVE AND SIZE LOOP */
static void
	LOCALFUNCTION__BEGIN_MOVE(struct webview *WINDOW, int HIT)
{
	POINT	CURSOR;
	int		BUTTON;

	BUTTON = VK_LBUTTON;

	if (GetSystemMetrics(SM_SWAPBUTTON))
		BUTTON = VK_RBUTTON;

	if (!(GetAsyncKeyState(BUTTON) & 0X8000))
		return ;

	GetCursorPos(&CURSOR);
	ReleaseCapture();
	SendMessage(
		WINDOW->priv.hwnd,
		WM_NCLBUTTONDOWN,
		(WPARAM)HIT,
		MAKELPARAM(CURSOR.x, CURSOR.y)
	);
}

static void
	LOCALFUNCTION__SEND_STATE(struct webview *WINDOW)
{
	char	*STATE;

	STATE = LOCALFUNCTION__STATE_JSON();

	if (STATE != NULL)
	{
		webview_emit(WINDOW, "state", STATE);
		free(STATE);
	}
}

static void
	LOCALFUNCTION__RUN_COMMAND(struct webview *WINDOW, void *ARGUMENT)
{
	char	*COMMAND;
	HWND	HWND_WINDOW;
	int		HIT;

	COMMAND = (char *)ARGUMENT;
	HWND_WINDOW = WINDOW->priv.hwnd;

	if (strcmp(COMMAND, "win:move") == 0)
	{
		/* THE WHOLE SCREEN HAS NOWHERE TO GO */
		if (!G_WINDOW_FULL.ON)
			LOCALFUNCTION__BEGIN_MOVE(WINDOW, HTCAPTION);
	}
	else if (strncmp(COMMAND, "win:size:", 9) == 0)
	{
		HIT = atoi(COMMAND + 9);

		if ((HIT >= HTLEFT) && (HIT <= HTBOTTOMRIGHT))
			LOCALFUNCTION__BEGIN_MOVE(WINDOW, HIT);
	}
	else if (strcmp(COMMAND, "win:max") == 0)
	{
		if (G_WINDOW_FULL.ON)
			WINDOW_FULL(HWND_WINDOW);
		else if (IsZoomed(HWND_WINDOW))
			ShowWindow(HWND_WINDOW, SW_RESTORE);
		else
			ShowWindow(HWND_WINDOW, SW_MAXIMIZE);

		LOCALFUNCTION__SEND_STATE(WINDOW);
	}
	else if (strcmp(COMMAND, "win:full") == 0)
	{
		WINDOW_FULL(HWND_WINDOW);
		LOCALFUNCTION__SEND_STATE(WINDOW);
	}
	else if (strcmp(COMMAND, "win:min") == 0)
		ShowWindow(HWND_WINDOW, SW_MINIMIZE);
	else if (strcmp(COMMAND, "win:state") == 0)
		LOCALFUNCTION__SEND_STATE(WINDOW);
	else if (strcmp(COMMAND, "win:ready") == 0)
	{
		G_READY = 1;
		LOCALFUNCTION__REVEAL(HWND_WINDOW);
	}
	else if (strcmp(COMMAND, "win:close") == 0)
	{
		/* NOBODY SEES IT BEING TAKEN APART */
		WINDOW_CLOAK(HWND_WINDOW, 1);
		G_MAY_CLOSE = 1;
		webview_terminate(WINDOW);
	}
	else if (strncmp(COMMAND, "win:private:", 12) == 0)
		LOCALFUNCTION__PRIVATE(HWND_WINDOW, COMMAND[12] == '1');
	else if (strncmp(COMMAND, "win:glass:", 10) == 0)
	{
		/* "x,y,width,height,radius;..." OF THE PANES, IN WINDOW PIXELS */
		if (G_ALPHA)
			webview_compositor_glass_rects(WINDOW, COMMAND + 10);

		/* SWITCHED OFF: ITS PANE IS MADE, SO IT IS THERE WHEN IT IS WANTED */
		if (G_ALPHA && !G_SETTINGS.GLASS)
			webview_compositor_glass_rects(WINDOW, "");
	}
	else if (strncmp(COMMAND, "app:", 4) == 0)
		LOCALFUNCTION__APP_COMMAND(WINDOW, COMMAND + 4);

	free(COMMAND);
}

/* window.webview.send(...): EVERYTHING THAT IS NOT A BINDING ENDS UP HERE */
static char *
	LOCALFUNCTION__ON_MESSAGE(struct webview *WINDOW, const char *ARGUMENT)
{
	char	*COPY;

	if (
		(strncmp(ARGUMENT, "win:", 4) != 0) &&
		(strncmp(ARGUMENT, "app:", 4) != 0)
	)
		return (NULL); /* "qp:drop" IS HANDLED BY THE DROP HANDLER */

	COPY = _strdup(ARGUMENT);

	if (COPY != NULL)
		webview_dispatch(WINDOW, &LOCALFUNCTION__RUN_COMMAND, COPY);

	return (NULL);
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                   THE FRAMELESS WINDOW                   |  //\\  */
/* '""""' #==========================================================# '""""' */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                    THE PAGE AND MAIN                     |  \\//  */
/*   \/   #==========================================================#   \/   */
/* A NEW STRING: TEXT WITH ITS FIRST MARKER REPLACED BY CONTENT */
static char *
	LOCALFUNCTION__REPLACE(
		const char *TEXT,
		const char *MARKER,
		const char *CONTENT
	)
{
	const char	*AT;
	char		*RESULT;
	size_t		BEFORE;
	size_t		SIZE;

	AT = strstr(TEXT, MARKER);

	if (AT == NULL)
		return (_strdup(TEXT));

	BEFORE = (size_t)(AT - TEXT);
	SIZE = strlen(TEXT) - strlen(MARKER) + strlen(CONTENT) + 1;
	RESULT = (char *)malloc(SIZE);

	if (RESULT == NULL)
		return (NULL);

	memcpy(RESULT, TEXT, BEFORE);
	memcpy(RESULT + BEFORE, CONTENT, strlen(CONTENT));
	strcpy(RESULT + BEFORE + strlen(CONTENT), AT + strlen(MARKER));
	return (RESULT);
}

/* index.html WITH ITS STYLE, SCRIPTS AND BUILT-IN TYPES PUT IN ITS MARKERS */
static char *
	LOCALFUNCTION__BUILD_PAGE(void)
{
	const char	*MARKERS[5];
	const char	*CONTENTS[5];
	char		*PAGE;
	char		*NEXT;
	int			INDEX;

	MARKERS[0] = "/*@STYLE_CSS@*/";
	CONTENTS[0] = FRONTEND_STYLE_CSS;
	MARKERS[1] = "/*@JS_JS@*/";
	CONTENTS[1] = FRONTEND_JS_JS;
	MARKERS[2] = "/*@LANG_JS@*/";
	CONTENTS[2] = FRONTEND_LANG_JS;
	MARKERS[3] = "/*@TYPES_JS@*/";
	CONTENTS[3] = FRONTEND_TYPES_JS;
	MARKERS[4] = "/*@APP_JS@*/";
	CONTENTS[4] = FRONTEND_APP_JS;
	PAGE = _strdup(FRONTEND_INDEX_HTML);

	for (INDEX = 0; (INDEX < 5) && (PAGE != NULL); INDEX++)
	{
		NEXT = LOCALFUNCTION__REPLACE(PAGE, MARKERS[INDEX], CONTENTS[INDEX]);
		free(PAGE);
		PAGE = NEXT;
	}

	return (PAGE);
}

/*
 * QUANTUM_PLAN.exe "C:\IT\MAP.qplan.png": THE PROJECT TO OPEN, AS A WHOLE
 * PATH (IT MAY BE GIVEN RELATIVE TO WHERE THE COMMAND WAS TYPED)
 */
static void
	LOCALFUNCTION__OPEN_ARGUMENT(const WCHAR *PATH)
{
	const DWORD	LENGTH = GetFullPathNameW(PATH, 1024, G_OPEN, NULL);

	if ((LENGTH == 0) || (LENGTH >= 1024))
		G_OPEN[0] = L'\0';
}

int
	main(void)
{
	WCHAR	**ARGV;
	int		ARGC;
	int		STATUS;
	int		UPDATED;
	int		NO_UPDATE;
	int		DEBUG_MODE;
	int		INDEX;
	char	*PAGE;
	HHOOK	UNSEEN;

	ARGV = CommandLineToArgvW(GetCommandLineW(), &ARGC);
	UPDATED = 0;
	NO_UPDATE = 0;
	DEBUG_MODE = 0;

	/* STARTED BY AN AI APP: NO WINDOW, ONLY THE WAY TO THE ONE THAT IS OPEN */
	if ((ARGV != NULL) && (ARGC > 1) && (lstrcmpiW(ARGV[1], AGENT_FLAG) == 0))
	{
		LocalFree(ARGV);
		return (AGENT_HELPER());
	}

	for (INDEX = 1; (ARGV != NULL) && (INDEX < ARGC); INDEX++)
		if (lstrcmpiW(ARGV[INDEX], UPDATER_FLAG) == 0)
			UPDATED = 1; /* THIS EXE JUST TOOK THE OLD ONE'S PLACE */
		else if (lstrcmpiW(ARGV[INDEX], L"-noupdate") == 0)
			NO_UPDATE = 1;
		else if (lstrcmpiW(ARGV[INDEX], L"-debug") == 0)
			DEBUG_MODE = 1;
		else if ((ARGV[INDEX][0] != L'-') && (G_OPEN[0] == L'\0'))
			LOCALFUNCTION__OPEN_ARGUMENT(ARGV[INDEX]);

	if (ARGV != NULL)
		LocalFree(ARGV);

	/* -debug: THE WEB LIBRARY'S LOG NEXT TO THE EXE, AND F12 */
	if (DEBUG_MODE)
		webview_log_file("QUANTUM_PLAN_LOG.txt");

	/*
	 * THE AUTO UPDATER, ONLY HERE, BEFORE THE WINDOW. RIGHT AFTER AN UPDATE
	 * IT DOES NOT LOOK AGAIN, SO A BROKEN RELEASE CAN NOT GO ROUND.
	 */
	SETTINGS_LOAD();
	SPLASH_START(L"" UPDATER_NAME L"-UPDATE", !UPDATED);
	UPDATER_CLEAN(UPDATED);

	if (!UPDATED && !NO_UPDATE && G_SETTINGS.UPDATES && UPDATER_AT_START())
	{
		SPLASH_END(0);
		return (0); /* THE NEW EXE RUNS NOW */
	}

	G_UPDATED = UPDATED;
	PROJECT_INIT();
	VAULT_INIT();
	CoInitializeEx(NULL, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE);
	/*
	 * WEBVIEW2 ONLY: THIS APP RUNS ON THE IT TEAM'S OWN PCS (WINDOWS 10 AND
	 * 11 HAVE IT). NO INTERNET EXPLORER WINDOW TO DESIGN TWICE.
	 */
	webview_set_backend_policy(WEBVIEW_BACKEND_WEBVIEW2);
	memset(&G_WINDOW, 0, sizeof(G_WINDOW));
	G_WINDOW.title = "Quantum Plan";
	G_WINDOW.width = 1400;
	G_WINDOW.height = 860;
	G_WINDOW.resizable = 1;
	G_WINDOW.external_invoke_cb = &LOCALFUNCTION__ON_MESSAGE;
	G_WINDOW.window.transparent = WEBVIEW_WINDOW_ALPHA;
	G_WINDOW.window.frameless = 1;
	G_WINDOW.window.center = 1;
	G_WINDOW.window.corner_radius = -1; /* SQUARE: THE PAGE ROUNDS IT */
	G_WINDOW.browser.accelerator_keys = WEBVIEW_OFF;
	G_WINDOW.browser.zoom_control = WEBVIEW_OFF;
	G_WINDOW.browser.status_bar = WEBVIEW_OFF;
	G_WINDOW.browser.context_menu = WEBVIEW_OFF;
#ifdef QUANTUM_PLAN_DEBUG /* F12 AND RIGHT CLICK > INSPECT */
	G_WINDOW.browser.devtools = WEBVIEW_ON;
	G_WINDOW.browser.context_menu = WEBVIEW_ON;
#else /* !QUANTUM_PLAN_DEBUG */
	G_WINDOW.browser.devtools = WEBVIEW_OFF;
#endif /* QUANTUM_PLAN_DEBUG */
	if (DEBUG_MODE)
		G_WINDOW.browser.devtools = WEBVIEW_ON;

	webview_set_glass_dark(1);
	webview_prefer_transparent(1);
	G_SESSION_CHANGED = &LOCALFUNCTION__SESSION_CHANGED;
	G_AGENT_TELL = &LOCALFUNCTION__AGENT_TELL;
	UNSEEN = WINDOW_UNSEEN(NULL);
	GRAPHICS_BEFORE();
	STATUS = webview_init(&G_WINDOW);
	GRAPHICS_AFTER();
	WINDOW_UNSEEN(UNSEEN);

	if (STATUS != 0)
	{
		SPLASH_END(0);

		if (STATUS == -2)
			MessageBoxW(
				NULL,
				L"Quantum Plan needs the Microsoft Edge WebView2 Runtime.",
				L"Quantum Plan",
				MB_ICONERROR
			);
		else
			MessageBoxW(
				NULL,
				L"The window could not be created.",
				L"Quantum Plan",
				MB_ICONERROR
			);

		return (1);
	}

	G_ALPHA = !webview_runtime_transparency_broken();
	WINDOW_BUTTONS(G_WINDOW.priv.hwnd);
	/* BEFORE ITS PLACE COMES BACK: IT MAY HAVE BEEN MAXIMIZED */
	LOCALFUNCTION__SUBCLASS(G_WINDOW.priv.hwnd, &LOCALFUNCTION__WINDOW_HOOK);
	SETTINGS_WINDOW_RESTORE(
		G_WINDOW.priv.hwnd,
		MulDiv(
			LOCALMACRO__MIN_WIDTH,
			(int)webview_window_dpi(G_WINDOW.priv.hwnd),
			96
		),
		MulDiv(
			LOCALMACRO__MIN_HEIGHT,
			(int)webview_window_dpi(G_WINDOW.priv.hwnd),
			96
		)
	);
	SPLASH_OVER(G_WINDOW.priv.hwnd);
	SetTimer(
		G_WINDOW.priv.hwnd,
		LOCALMACRO__REVEAL,
		LOCALMACRO__REVEAL_MS,
		NULL
	);
	WTSRegisterSessionNotification(G_WINDOW.priv.hwnd, NOTIFY_FOR_THIS_SESSION);

	if (G_ALPHA)
		LOCALFUNCTION__APPLY_GLASS(&G_WINDOW);
	else
	{
		/* WEBVIEW2 144 AND 145 PAINT NO ALPHA: WINDOWS' GLASS, SQUARE PAGE */
		G_WINDOW.window.transparent = WEBVIEW_WINDOW_GLASS;
		webview_window_transparency(&G_WINDOW, WEBVIEW_WINDOW_GLASS);
		webview_window_set_corner_radius(&G_WINDOW, 8);
	}

	webview_bind(&G_WINDOW, "qp.call", &LOCALFUNCTION__BIND_CALL, NULL);
	webview_bind(&G_WINDOW, "qp.state", &LOCALFUNCTION__BIND_STATE, NULL);
	webview_bind(&G_WINDOW, "qp.setting", &LOCALFUNCTION__BIND_SETTING, NULL);
	webview_bind(&G_WINDOW, "qp.graphics", &LOCALFUNCTION__BIND_GRAPHICS, NULL);
	webview_bind(&G_WINDOW, "qp.browse", &LOCALFUNCTION__BIND_BROWSE, NULL);
	webview_bind(&G_WINDOW, "qp.pdf", &LOCALFUNCTION__BIND_PDF, NULL);
	webview_bind(
		&G_WINDOW,
		"qp.update_check",
		&LOCALFUNCTION__BIND_UPDATE_CHECK,
		NULL
	);
	PAGE = LOCALFUNCTION__BUILD_PAGE();
	webview_set_html(&G_WINDOW, TEXT_OR(PAGE, "<p>Out of memory</p>"));
	free(PAGE);

	while (webview_loop(&G_WINDOW, 1) == 0)
		LOCALFUNCTION__HOOK_DROP();

	SPLASH_END(0);
	webview_exit(&G_WINDOW);
	PROJECT_END();
	return (0);
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                    THE PAGE AND MAIN                     |  //\\  */
/* '""""' #==========================================================# '""""' */
