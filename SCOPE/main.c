/******************************************************************************\
# C - QUANTUM_PLAN_SCOPE                         #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/19 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/24 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                     QUANTUM PLAN SCOPE (THE SCANNER)                     |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| CARRIED TO A PC ON A STICK: IT FINDS WHAT IS THERE (THE PC AND WHAT IS   |*|
|*| IN IT, MONITORS, KEYBOARDS AND MICE, PRINTERS), SHOWS IT AS A LIST TO    |*|
|*| CHECK AND CHANGE (A PRINTER'S DRIVER CAN BE PUT IN), AND SAVES EACH ONE  |*|
|*| AS AN OBJECT FILE (NAME.png) IN A FOLDER. DROPPED ON QUANTUM PLAN, THEY  |*|
|*| COME IN. NOTHING IS INSTALLED, NOTHING NEEDS AN ADMINISTRATOR.           |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [PAGE (JAVASCRIPT)]                                                 : *|
|* : 1|                                                                     : *|
|* : 2| await scope.call("scope.scan", {});                                 : *|
|* : 3| await scope.call("scope.export", {path, picture, json, files});     : *|
|* : 4| await scope.call("scope.file", {path});                             : *|
|* : 5| await scope.browse("open" | "folder", title);                       : *|
|* : 6| webview.on("scope.step", function({step, what, at, of}) {});        : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

/* **************************** [v] INCLUDES [v] **************************** */
#include "../WEBVIEW/WEBVIEW.H"
/******* "^^^^^^^^^^^^^^^^^^^^^"
 * struct webview;
 * #define WEBVIEW_ON
 * #define WEBVIEW_OFF
 * #define WEBVIEW_BACKEND_WEBVIEW2
 * #define WEBVIEW_DIALOG_TYPE_OPEN
 * #define WEBVIEW_DIALOG_FLAG_FILE
 * #define WEBVIEW_DIALOG_FLAG_DIRECTORY
 * WEBVIEW_API int		webview_init(struct webview *);
 * WEBVIEW_API int		webview_loop(struct webview *, int);
 * WEBVIEW_API void	webview_exit(struct webview *);
 * WEBVIEW_API int		webview_bind(
 * 	struct webview *, const char *, webview_bind_fn, void *
 * );
 * WEBVIEW_API void	webview_return(
 * 	struct webview *, const char *, int, const char *
 * );
 * WEBVIEW_API void	webview_dispatch(
 * 	struct webview *, webview_dispatch_fn, void *
 * );
 * WEBVIEW_API void	webview_dialog(
 * 	struct webview *, int, int, const char *, const char *, char *, size_t
 * );
 * WEBVIEW_API int		webview_emit_async(
 * 	struct webview *, const char *, const char *
 * );
 * WEBVIEW_API void	webview_set_html(struct webview *, const char *);
 * WEBVIEW_API void	webview_set_backend_policy(int);
 */
#include "../WEBVIEW/WV_VALUE.H"
/******* "^^^^^^^^^^^^^^^^^^^^^^"
 * typedef	wv_value;
 * wv_value	*wv_parse(const char *);
 * wv_value	*wv_at(wv_value *, int);
 * char		*wv_json(wv_value *);
 * void		wv_free(wv_value *);
 */
#include "MODULES/SCAN.H"
/******* "^^^^^^^^^^^^^^^"
 * static char	*SCAN_RUN(wv_value *);
 */
#include "MODULES/STEPS.H"
/******* "^^^^^^^^^^^^^^^^"
 * static T_STEPS_SAY	G_STEPS_SAY;
 */
#include "MODULES/EXPORT.H"
/******* "^^^^^^^^^^^^^^^^^"
 * static char	*EXPORT_RUN(wv_value *);
 * static char	*EXPORT_FILE_INFO(wv_value *);
 */
#include "FRONTEND.H"
/******* "^^^^^^^^^^^^"
 * #define FRONTEND_INDEX_HTML
 * #define FRONTEND_STYLE_CSS
 * #define FRONTEND_TYPES_JS
 * #define FRONTEND_SCOPE_JS
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* **************************** [v] GLOBALS [v] ***************************** */
#define SCOPE_WIDTH 580 /* THE WINDOW'S INSIDE, ON A SCREEN AT 100% */
#define SCOPE_HEIGHT 480

static struct webview	G_WINDOW;

typedef char	*(*T_SCOPE_COMMAND)(wv_value *);

typedef struct S_SCOPE_COMMAND
{
	const char		*NAME;
	T_SCOPE_COMMAND	RUN;
}	S_SCOPE_COMMAND;

static const S_SCOPE_COMMAND	G_COMMANDS[] = {
	{"scope.scan", &SCAN_RUN},
	{"scope.export", &EXPORT_RUN},
	{"scope.file", &EXPORT_FILE_INFO},
	{NULL, NULL}
};

typedef struct S_CALL
{
	struct webview	*WINDOW;
	char			*SEQ;
	char			*ARGUMENTS;
}	S_CALL;
/* **************************** [^] GLOBALS [^] ***************************** */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                  BINDINGS FOR THE PAGE                   |  \\//  */
/*   \/   #==========================================================#   \/   */
/* WHAT THE SCAN IS DOING, TO THE PAGE. IT COMES FROM THE SCAN'S THREAD */
static void
	LOCALFUNCTION__STEP(const char *JSON)
{
	webview_emit_async(&G_WINDOW, "scope.step", JSON);
}

/* ONE CALL ON ITS OWN THREAD: A SCAN TAKES SECONDS, THE WINDOW STAYS ALIVE */
static DWORD WINAPI
	LOCALFUNCTION__CALL_THREAD(LPVOID PARAMETER)
{
	S_CALL		*CALL;
	wv_value	*LIST;
	const char	*NAME;
	char		*ANSWER;
	int			AT;

	CALL = (S_CALL *)PARAMETER;
	LIST = wv_parse(CALL->ARGUMENTS);
	NAME = wv_string(wv_at(LIST, 0));
	ANSWER = NULL;

	for (AT = 0; (NAME != NULL) && (G_COMMANDS[AT].NAME != NULL); AT++)
	{
		if (strcmp(G_COMMANDS[AT].NAME, NAME) == 0)
		{
			ANSWER = G_COMMANDS[AT].RUN(wv_at(LIST, 1));
			break ;
		}
	}

	if (ANSWER == NULL)
		ANSWER = ANSWER_FAIL("unknown", "Unknown command");

	webview_return(
		CALL->WINDOW,
		CALL->SEQ,
		0,
		TEXT_OR(ANSWER, "{\"ok\":false,\"error\":\"Out of memory\"}")
	);
	free(ANSWER);
	wv_free(LIST);
	free(CALL->SEQ);
	free(CALL->ARGUMENTS);
	free(CALL);
	return (0);
}

/* scope.call(command, args) -> Promise OF {ok, code, error, data} */
static void
	LOCALFUNCTION__BIND_CALL(
		struct webview *WINDOW,
		const char *SEQ,
		const char *ARGUMENTS,
		void *USERDATA
	)
{
	S_CALL	*CALL;
	HANDLE	THREAD;

	(void)USERDATA;
	CALL = (S_CALL *)malloc(sizeof(S_CALL));

	if (CALL == NULL)
	{
		webview_return(WINDOW, SEQ, 0, "{\"ok\":false,\"error\":\"Memory\"}");
		return ;
	}

	CALL->WINDOW = WINDOW;
	CALL->SEQ = _strdup(SEQ);
	CALL->ARGUMENTS = _strdup(TEXT_OR(ARGUMENTS, "[]"));
	THREAD = CreateThread(NULL, 0, &LOCALFUNCTION__CALL_THREAD, CALL, 0, NULL);

	if (THREAD == NULL)
	{
		LOCALFUNCTION__CALL_THREAD(CALL);
		return ;
	}

	CloseHandle(THREAD);
}

/* THE DIALOG MUST RUN ON THE WINDOW'S OWN THREAD */
static void
	LOCALFUNCTION__RUN_BROWSE(struct webview *WINDOW, void *ARGUMENT)
{
	S_CALL		*CALL;
	wv_value	*LIST;
	const char	*KIND;
	char		RESULT[4096];
	int			FLAGS;
	S_JSON		JSON;

	CALL = (S_CALL *)ARGUMENT;
	LIST = wv_parse(CALL->ARGUMENTS);
	KIND = wv_string(wv_at(LIST, 0));
	RESULT[0] = '\0';
	FLAGS = WEBVIEW_DIALOG_FLAG_FILE;

	if ((KIND != NULL) && (strcmp(KIND, "folder") == 0))
		FLAGS = WEBVIEW_DIALOG_FLAG_DIRECTORY;

	webview_dialog(
		WINDOW,
		WEBVIEW_DIALOG_TYPE_OPEN,
		FLAGS,
		wv_string(wv_at(LIST, 1)),
		NULL,
		RESULT,
		sizeof(RESULT)
	);
	JSON_INIT(&JSON);

	if (RESULT[0] != '\0')
		JSON_STRING(&JSON, RESULT);
	else
		JSON_NULL(&JSON);

	webview_return(WINDOW, CALL->SEQ, 0, JSON_TEXT(&JSON));
	JSON_FREE(&JSON);
	wv_free(LIST);
	free(CALL->SEQ);
	free(CALL->ARGUMENTS);
	free(CALL);
}

/* scope.browse("open" | "folder", title) -> A PATH, OR null */
static void
	LOCALFUNCTION__BIND_BROWSE(
		struct webview *WINDOW,
		const char *SEQ,
		const char *ARGUMENTS,
		void *USERDATA
	)
{
	S_CALL	*CALL;

	(void)USERDATA;
	CALL = (S_CALL *)malloc(sizeof(S_CALL));

	if (CALL == NULL)
	{
		webview_return(WINDOW, SEQ, 0, "null");
		return ;
	}

	CALL->WINDOW = WINDOW;
	CALL->SEQ = _strdup(SEQ);
	CALL->ARGUMENTS = _strdup(TEXT_OR(ARGUMENTS, "[]"));
	webview_dispatch(WINDOW, &LOCALFUNCTION__RUN_BROWSE, CALL);
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                  BINDINGS FOR THE PAGE                   |  //\\  */
/* '""""' #==========================================================# '""""' */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                    THE PAGE AND MAIN                     |  \\//  */
/*   \/   #==========================================================#   \/   */
/* TEXT WITH MARKER REPLACED BY CONTENT: A NEW TEXT, OR NULL */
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

	AT = strstr(TEXT, MARKER);

	if (AT == NULL)
		return (_strdup(TEXT));

	BEFORE = (size_t)(AT - TEXT);
	RESULT = (char *)malloc(
		strlen(TEXT) - strlen(MARKER) + strlen(CONTENT) + 1
	);

	if (RESULT == NULL)
		return (NULL);

	memcpy(RESULT, TEXT, BEFORE);
	memcpy(RESULT + BEFORE, CONTENT, strlen(CONTENT));
	strcpy(RESULT + BEFORE + strlen(CONTENT), AT + strlen(MARKER));
	return (RESULT);
}

/* index.html WITH ITS STYLE, THE TYPES AND ITS SCRIPT PUT IN ITS MARKERS */
static char *
	LOCALFUNCTION__BUILD_PAGE(void)
{
	const char	*MARKERS[3];
	const char	*CONTENTS[3];
	char		*PAGE;
	char		*NEXT;
	int			AT;

	MARKERS[0] = "/*@STYLE_CSS@*/";
	CONTENTS[0] = FRONTEND_STYLE_CSS;
	MARKERS[1] = "/*@TYPES_JS@*/";
	CONTENTS[1] = FRONTEND_TYPES_JS;
	MARKERS[2] = "/*@SCOPE_JS@*/";
	CONTENTS[2] = FRONTEND_SCOPE_JS;
	PAGE = _strdup(FRONTEND_INDEX_HTML);

	for (AT = 0; (AT < 3) && (PAGE != NULL); AT++)
	{
		NEXT = LOCALFUNCTION__REPLACE(PAGE, MARKERS[AT], CONTENTS[AT]);
		free(PAGE);
		PAGE = NEXT;
	}

	return (PAGE);
}

/* PIXELS AT 100% AS THIS PC'S SCREEN SHOWS THEM (125%, 150% ...) */
static int
	LOCALFUNCTION__SCALE(int PIXELS)
{
	HDC	SCREEN;
	int	DPI;

	DPI = 96;
	SCREEN = GetDC(NULL);

	if (SCREEN != NULL)
	{
		DPI = GetDeviceCaps(SCREEN, LOGPIXELSX);
		ReleaseDC(NULL, SCREEN);
	}

	if (DPI < 96)
		DPI = 96;

	return (MulDiv(PIXELS, DPI, 96));
}

int
	main(void)
{
	char	*PAGE;
	int		STATUS;

	CoInitializeEx(NULL, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE);
	webview_set_backend_policy(WEBVIEW_BACKEND_WEBVIEW2);
	memset(&G_WINDOW, 0, sizeof(G_WINDOW));
	G_WINDOW.title = "Quantum Plan Scope";
	G_WINDOW.width = LOCALFUNCTION__SCALE(SCOPE_WIDTH);
	G_WINDOW.height = LOCALFUNCTION__SCALE(SCOPE_HEIGHT);
	G_WINDOW.resizable = 1;
	G_WINDOW.window.center = 1;
	G_WINDOW.browser.accelerator_keys = WEBVIEW_OFF;
	G_WINDOW.browser.zoom_control = WEBVIEW_OFF;
	G_WINDOW.browser.status_bar = WEBVIEW_OFF;
	G_WINDOW.browser.context_menu = WEBVIEW_OFF;
	G_WINDOW.browser.devtools = WEBVIEW_OFF;
	STATUS = webview_init(&G_WINDOW);

	if (STATUS != 0)
	{
		MessageBoxW(
			NULL,
			L"Quantum Plan Scope needs the Microsoft Edge WebView2 Runtime.",
			L"Quantum Plan Scope",
			MB_ICONERROR
		);
		return (1);
	}

	G_STEPS_SAY = &LOCALFUNCTION__STEP;
	webview_bind(&G_WINDOW, "scope.call", &LOCALFUNCTION__BIND_CALL, NULL);
	webview_bind(&G_WINDOW, "scope.browse", &LOCALFUNCTION__BIND_BROWSE, NULL);
	PAGE = LOCALFUNCTION__BUILD_PAGE();
	webview_set_html(&G_WINDOW, TEXT_OR(PAGE, "<p>Out of memory</p>"));
	free(PAGE);

	while (webview_loop(&G_WINDOW, 1) == 0)
	{}

	webview_exit(&G_WINDOW);
	return (0);
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                    THE PAGE AND MAIN                     |  //\\  */
/* '""""' #==========================================================# '""""' */
