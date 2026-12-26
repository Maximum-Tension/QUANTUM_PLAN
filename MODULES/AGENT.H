/******************************************************************************\
# H - AGENT                                      #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/26 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/26 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                     AI AGENTS WORK IN THE PROJECT                        |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| CLAUDE, CURSOR, CODEX ... TALK TO A PROGRAM THROUGH "MCP" (THE MODEL     |*|
|*| CONTEXT PROTOCOL): THEY START A HELPER AND WRITE JSON LINES TO ITS       |*|
|*| STANDARD INPUT. THE HELPER IS THIS SAME EXE: QUANTUM_PLAN.exe --mcp      |*|
|*|                                                                          |*|
|*| IT HAS NO WINDOW AND KNOWS NOTHING ABOUT PROJECTS. IT ANSWERS WHAT AN    |*|
|*| AI APP ASKS WHEN IT STARTS (AGENT_TOOLS.H) AND HANDS THE REST, A LINE AT |*|
|*| A TIME, TO THE QUANTUM PLAN WINDOW THE USER LOOKED AT LAST, THROUGH A    |*|
|*| PIPE OF THAT WINDOW'S PROCESS. THE PAGE DOES THE WORK THERE, SO WHAT AN  |*|
|*| AI DOES GOES THE SAME WAY AS WHAT THE MOUSE DOES (UNDO, SHARING, SAVING).|*|
|*|                                                                          |*|
|*| THE PIPE IS THERE ONLY WHILE THE USER HAS IT ON (SETTINGS > AI), ONLY    |*|
|*| FOR PROGRAMS OF THE SAME WINDOWS USER, AND NEVER FROM ANOTHER PC.        |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [PAGE (JAVASCRIPT)]                                                 : *|
|* : 1|                                                                     : *|
|* : 2| await qp.call("agent.start", {});             THE PIPE OPENS        : *|
|* : 3| window.webview.on("agent", fn);    {id, call: {client, tool, args}} : *|
|* : 4| await qp.call("agent.answer", {id, text});    TEXT: A TOOL RESULT   : *|
|* : 5| await qp.call("agent.stop", {});              IT IS GONE            : *|
|* : 6| await qp.call("agent.where", {});             THIS EXE'S PATH       : *|
|* :                                                                        : *|
|* :  v [AN AI APP]                                                         : *|
|* : 1|                                                                     : *|
|* : 2| {"command": "C:\\...\\QUANTUM_PLAN.exe", "args": ["--mcp"]}          : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef AGENT_H
#define AGENT_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "ANSWER.H"
/******* "^^^^^^^^"
 * static char	*ANSWER_FAIL(const char *, const char *);
 * static char	*ANSWER_FAIL_WINDOWS(const char *, const char *, DWORD);
 * static char	*ANSWER_OK_RAW(const char *);
 * static char	*ANSWER_OK_JSON(S_JSON *);
 */
#include "UPDATER.H"
/******* "^^^^^^^^^"
 * #define UPDATER_VERSION
 */
#include "AGENT_TOOLS.H"
/******* "^^^^^^^^^^^^^"
 * static const char	G_AGENT_ABOUT[];
 * static const char	G_AGENT_TOOLS[];
 */
#include <sddl.h>
/******* "^^^^^^"
 * #define SDDL_REVISION_1
 * BOOL	ConvertSidToStringSidW(PSID, LPWSTR *);
 * BOOL	ConvertStringSecurityDescriptorToSecurityDescriptorW(
 * 	LPCWSTR, DWORD, PSECURITY_DESCRIPTOR *, PULONG
 * );
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] STATE [v] ****************************** */
#define AGENT_FLAG L"--mcp"
#define AGENT_PATIENCE 120000 /* ms: THE LONGEST A TOOL MAY TAKE */
#define AGENT_MAX_LINE 0X4000000 /* 64 MB: ONE MESSAGE */
#define AGENT_MODERN "2026-07-28" /* NO HANDSHAKE FROM THIS ONE ON */
#define AGENT_LEGACY "2025-11-25" /* THE LAST ONE WITH "initialize" */

#ifndef PIPE_REJECT_REMOTE_CLIENTS
#define PIPE_REJECT_REMOTE_CLIENTS 0X8 /* NOT IN VERY OLD HEADERS */
#endif /* !PIPE_REJECT_REMOTE_CLIENTS */

/* A QUESTION THE PAGE HAS NOT ANSWERED YET */
struct	S_AGENT_ASK
{
	long				ID;
	HANDLE				READY; /* SET: THE ANSWER IS THERE */
	char				*ANSWER;
	struct S_AGENT_ASK	*NEXT;
};

struct	S_AGENT
{
	CRITICAL_SECTION	LOCK;
	volatile LONG		READY; /* LOCK IS SET UP */
	volatile LONG		ON; /* THE USER LETS AN AI IN */
	HANDLE				THREAD;
	long				LAST; /* THE LAST QUESTION'S ID */
	struct S_AGENT_ASK	*ASKS;
};

/* LINES OUT OF A PIPE OR THE STANDARD INPUT */
struct	S_AGENT_READER
{
	HANDLE	FROM;
	char	*DATA;
	size_t	SIZE; /* OF DATA */
	size_t	USED; /* BYTES READ INTO IT */
	size_t	TAKEN; /* BYTES GIVEN OUT AS LINES ALREADY */
};

static struct S_AGENT	G_AGENT;

/*
 * MAIN.C SETS IT: HANDS {"id", "call"} TO THE PAGE ("agent" EVENT). CALLED ON A
 * PIPE'S OWN THREAD; IT HAS TO GET IT TO THE UI THREAD.
 */
static void	(*G_AGENT_TELL)(const char *);
/* ***************************** [^] STATE [^] ****************************** */

/* ***************************** [v] LINES [v] ****************************** */
/* THE NEXT LINE, WITHOUT ITS END, OR NULL: THE OTHER SIDE IS GONE */
static char *
	LOCALFUNCTION__AGENT_LINE(struct S_AGENT_READER *READER)
{
	char	*LINE;
	char	*END;
	char	*GROWN;
	size_t	LOOKED;
	DWORD	GOT;

	if (READER->TAKEN > 0)
	{
		READER->USED -= READER->TAKEN;
		memmove(READER->DATA, READER->DATA + READER->TAKEN, READER->USED);
		READER->TAKEN = 0;
	}

	LOOKED = 0;

	for (;;)
	{
		END = NULL;

		if (READER->USED > LOOKED)
			END = (char *)memchr(
				READER->DATA + LOOKED,
				'\n',
				READER->USED - LOOKED
			);

		if (END != NULL)
		{
			LINE = READER->DATA;
			READER->TAKEN = (size_t)(END - LINE) + 1;
			*END = '\0';

			if ((END > LINE) && (END[-1] == '\r'))
				END[-1] = '\0';

			return (LINE);
		}

		LOOKED = READER->USED;

		if (READER->SIZE - READER->USED < 0X10000)
		{
			if (READER->SIZE > AGENT_MAX_LINE)
				return (NULL);

			GROWN = (char *)realloc(READER->DATA, READER->SIZE * 2 + 0X20000);

			if (GROWN == NULL)
				return (NULL);

			READER->DATA = GROWN;
			READER->SIZE = READER->SIZE * 2 + 0X20000;
		}

		if (
			!ReadFile(
				READER->FROM,
				READER->DATA + READER->USED,
				0X10000,
				&GOT,
				NULL
			) ||
			(GOT == 0)
		)
			return (NULL);

		READER->USED += GOT;
	}
}

/* TEXT AND THE END OF ITS LINE. 0: THE OTHER SIDE IS GONE */
static int
	LOCALFUNCTION__AGENT_WRITE(HANDLE TO, const char *TEXT)
{
	size_t	LEFT;
	DWORD	PART;
	DWORD	GONE;

	LEFT = strlen(TEXT);

	while (LEFT > 0)
	{
		PART = 0X10000;

		if (LEFT < PART)
			PART = (DWORD)LEFT;

		if (!WriteFile(TO, TEXT, PART, &GONE, NULL) || (GONE == 0))
			return (0);

		TEXT += GONE;
		LEFT -= GONE;
	}

	return (WriteFile(TO, "\n", 1, &GONE, NULL) != 0);
}

/* "\\.\pipe\QUANTUM_PLAN_AI_1234": THE PIPE OF A RUNNING QUANTUM PLAN */
static void
	LOCALFUNCTION__AGENT_PIPE_NAME(WCHAR *NAME, DWORD PROCESS)
{
	wsprintfW(NAME, L"\\\\.\\pipe\\QUANTUM_PLAN_AI_%lu", PROCESS);
}
/* ***************************** [^] LINES [^] ****************************** */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |               IN THE APP: THE PIPE'S SERVER              |  \\//  */
/*   \/   #==========================================================#   \/   */
static void
	LOCALFUNCTION__AGENT_READY(void)
{
	if (G_AGENT.READY)
		return ;

	InitializeCriticalSection(&G_AGENT.LOCK);
	G_AGENT.READY = 1;
}

/* A TOOL RESULT THAT SAYS WHAT WENT WRONG: THE AI TELLS THE USER */
static char *
	LOCALFUNCTION__AGENT_SORRY(const char *TEXT)
{
	S_JSON	JSON;
	char	*RESULT;

	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "content");
	JSON_ARRAY_BEGIN(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "type");
	JSON_STRING(&JSON, "text");
	JSON_KEY(&JSON, "text");
	JSON_STRING(&JSON, TEXT);
	JSON_OBJECT_END(&JSON);
	JSON_ARRAY_END(&JSON);
	JSON_KEY(&JSON, "isError");
	JSON_BOOL(&JSON, 1);
	JSON_OBJECT_END(&JSON);
	RESULT = _strdup(JSON_TEXT(&JSON));
	JSON_FREE(&JSON);
	return (RESULT);
}

/* ONE QUESTION TO THE PAGE, AND ITS ANSWER (A NEW STRING) */
static char *
	LOCALFUNCTION__AGENT_ASK(const char *CALL)
{
	struct S_AGENT_ASK	ASK;
	struct S_AGENT_ASK	**AT;
	S_JSON				JSON;

	ASK.ANSWER = NULL;
	ASK.READY = CreateEventW(NULL, TRUE, FALSE, NULL);

	if (ASK.READY == NULL)
		return (NULL);

	EnterCriticalSection(&G_AGENT.LOCK);
	ASK.ID = ++G_AGENT.LAST;
	ASK.NEXT = G_AGENT.ASKS;
	G_AGENT.ASKS = &ASK;
	LeaveCriticalSection(&G_AGENT.LOCK);
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "id");
	JSON_INT(&JSON, ASK.ID);
	JSON_KEY(&JSON, "call");
	JSON_RAW(&JSON, CALL);
	JSON_OBJECT_END(&JSON);

	if (!JSON.FAILED && (G_AGENT_TELL != NULL))
	{
		G_AGENT_TELL(JSON_TEXT(&JSON));
		WaitForSingleObject(ASK.READY, AGENT_PATIENCE);
	}

	JSON_FREE(&JSON);
	EnterCriticalSection(&G_AGENT.LOCK);

	for (AT = &G_AGENT.ASKS; *AT != NULL; AT = &(*AT)->NEXT)
	{
		if (*AT == &ASK)
		{
			*AT = ASK.NEXT;
			break ;
		}
	}

	LeaveCriticalSection(&G_AGENT.LOCK);
	CloseHandle(ASK.READY);
	return (ASK.ANSWER);
}

/* ONE HELPER ON THE PIPE: QUESTION, ANSWER, UNTIL IT GOES */
static DWORD WINAPI
	LOCALFUNCTION__AGENT_SERVE(LPVOID PARAMETER)
{
	struct S_AGENT_READER	READER;
	wv_value				*CALL;
	char					*CLEAN;
	char					*LINE;
	char					*ANSWER;
	int						SENT;

	memset(&READER, 0, sizeof(READER));
	READER.FROM = (HANDLE)PARAMETER;
	SENT = 1;

	while (SENT && ((LINE = LOCALFUNCTION__AGENT_LINE(&READER)) != NULL))
	{
		/* THE USER TURNED IT OFF MEANWHILE */
		if (!G_AGENT.ON)
			break ;

		/* READ AND WRITTEN AGAIN: ONLY WHOLE, VALID JSON GETS TO THE PAGE */
		CALL = wv_parse(LINE);
		CLEAN = wv_json(CALL);
		wv_free(CALL);
		ANSWER = NULL;

		if ((CLEAN != NULL) && (CLEAN[0] == '{'))
			ANSWER = LOCALFUNCTION__AGENT_ASK(CLEAN);

		free(CLEAN);

		if (ANSWER == NULL)
			ANSWER = LOCALFUNCTION__AGENT_SORRY(
				"Quantum Plan did not answer. It may be busy: try again."
			);

		SENT = (ANSWER != NULL) &&
			LOCALFUNCTION__AGENT_WRITE(READER.FROM, ANSWER);
		free(ANSWER);
	}

	FlushFileBuffers(READER.FROM);
	DisconnectNamedPipe(READER.FROM);
	CloseHandle(READER.FROM);
	free(READER.DATA);
	return (0);
}

/*
 * ONLY THIS WINDOWS USER MAY OPEN THE PIPE (AND WINDOWS ITSELF). NULL: THE
 * PIPE IS NOT MADE THEN, IT IS NEVER OPEN TO EVERYBODY. LocalFree() IT.
 */
static PSECURITY_DESCRIPTOR
	LOCALFUNCTION__AGENT_ONLY_ME(void)
{
	PSECURITY_DESCRIPTOR	RESULT;
	WCHAR					RULE[320];
	BYTE					USER[256];
	WCHAR					*SID;
	HANDLE					TOKEN;
	DWORD					SIZE;

	RESULT = NULL;

	if (!OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &TOKEN))
		return (NULL);

	if (
		GetTokenInformation(TOKEN, TokenUser, USER, sizeof(USER), &SIZE) &&
		ConvertSidToStringSidW(((TOKEN_USER *)USER)->User.Sid, &SID)
	)
	{
		if (lstrlenW(SID) < 200)
		{
			wsprintfW(RULE, L"D:P(A;;GA;;;SY)(A;;GA;;;%s)", SID);

			if (
				!ConvertStringSecurityDescriptorToSecurityDescriptorW(
					RULE,
					SDDL_REVISION_1,
					&RESULT,
					NULL
				)
			)
				RESULT = NULL;
		}

		LocalFree(SID);
	}

	CloseHandle(TOKEN);
	return (RESULT);
}

/* WAITS FOR HELPERS, ONE AFTER THE OTHER; EACH GETS ITS OWN THREAD */
static DWORD WINAPI
	LOCALFUNCTION__AGENT_LISTEN(LPVOID PARAMETER)
{
	SECURITY_ATTRIBUTES	RIGHTS;
	WCHAR				NAME[64];
	HANDLE				PIPE;
	HANDLE				THREAD;

	(void)PARAMETER;
	LOCALFUNCTION__AGENT_PIPE_NAME(NAME, GetCurrentProcessId());
	RIGHTS.nLength = sizeof(RIGHTS);
	RIGHTS.bInheritHandle = FALSE;
	RIGHTS.lpSecurityDescriptor = LOCALFUNCTION__AGENT_ONLY_ME();

	while (G_AGENT.ON && (RIGHTS.lpSecurityDescriptor != NULL))
	{
		PIPE = CreateNamedPipeW(
			NAME,
			PIPE_ACCESS_DUPLEX,
			PIPE_TYPE_BYTE | PIPE_READMODE_BYTE | PIPE_WAIT |
				PIPE_REJECT_REMOTE_CLIENTS,
			PIPE_UNLIMITED_INSTANCES,
			0X10000,
			0X10000,
			0,
			&RIGHTS
		);

		if (PIPE == INVALID_HANDLE_VALUE)
			break ;

		if (
			!ConnectNamedPipe(PIPE, NULL) &&
			(GetLastError() != ERROR_PIPE_CONNECTED)
		)
		{
			CloseHandle(PIPE);
			continue ;
		}

		THREAD = NULL;

		if (G_AGENT.ON)
			THREAD = CreateThread(
				NULL,
				0,
				&LOCALFUNCTION__AGENT_SERVE,
				PIPE,
				0,
				NULL
			);

		if (THREAD != NULL)
			CloseHandle(THREAD);
		else
			CloseHandle(PIPE);
	}

	if (RIGHTS.lpSecurityDescriptor != NULL)
		LocalFree(RIGHTS.lpSecurityDescriptor);

	return (0);
}

/* agent.start: THE USER LETS AN AI IN */
static char *
	AGENT_START(wv_value *ARGS)
{
	(void)ARGS;
	LOCALFUNCTION__AGENT_READY();
	EnterCriticalSection(&G_AGENT.LOCK);

	if (!G_AGENT.ON)
	{
		G_AGENT.ON = 1;
		G_AGENT.THREAD = CreateThread(
			NULL,
			0,
			&LOCALFUNCTION__AGENT_LISTEN,
			NULL,
			0,
			NULL
		);

		if (G_AGENT.THREAD == NULL)
			G_AGENT.ON = 0;
	}

	LeaveCriticalSection(&G_AGENT.LOCK);

	if (!G_AGENT.ON)
		return (ANSWER_FAIL("thread", "The AI connection could not be opened"));

	return (ANSWER_OK_RAW("true"));
}

/* agent.stop: NOBODY COMES IN ANY MORE, AND WHO IS IN GETS NO ANSWER */
static char *
	AGENT_STOP(wv_value *ARGS)
{
	WCHAR	NAME[64];
	HANDLE	THREAD;
	HANDLE	PIPE;

	(void)ARGS;
	LOCALFUNCTION__AGENT_READY();
	EnterCriticalSection(&G_AGENT.LOCK);
	THREAD = G_AGENT.THREAD;
	G_AGENT.THREAD = NULL;
	G_AGENT.ON = 0;
	LeaveCriticalSection(&G_AGENT.LOCK);

	if (THREAD == NULL)
		return (ANSWER_OK_RAW("true"));

	/* IT WAITS FOR SOMEONE TO CONNECT: WE DO, AND IT SEES THAT IT IS OVER */
	LOCALFUNCTION__AGENT_PIPE_NAME(NAME, GetCurrentProcessId());

	while (WaitForSingleObject(THREAD, 50) == WAIT_TIMEOUT)
	{
		PIPE = CreateFileW(
			NAME,
			GENERIC_READ | GENERIC_WRITE,
			0,
			NULL,
			OPEN_EXISTING,
			0,
			NULL
		);

		if (PIPE != INVALID_HANDLE_VALUE)
			CloseHandle(PIPE);
	}

	CloseHandle(THREAD);
	return (ANSWER_OK_RAW("true"));
}

/* agent.answer {id, text}: WHAT THE PAGE SAYS TO A QUESTION */
static char *
	AGENT_ANSWER(wv_value *ARGS)
{
	struct S_AGENT_ASK	*ASK;
	const char			*TEXT;
	long				ID;
	int					FOUND;

	TEXT = wv_string(wv_get(ARGS, "text"));
	ID = (long)wv_number(wv_get(ARGS, "id"));
	FOUND = 0;
	LOCALFUNCTION__AGENT_READY();
	EnterCriticalSection(&G_AGENT.LOCK);

	for (ASK = G_AGENT.ASKS; ASK != NULL; ASK = ASK->NEXT)
	{
		if ((ASK->ID == ID) && (ASK->ANSWER == NULL) && (TEXT != NULL))
		{
			ASK->ANSWER = _strdup(TEXT);
			SetEvent(ASK->READY);
			FOUND = 1;
		}
	}

	LeaveCriticalSection(&G_AGENT.LOCK);

	if (!FOUND)
		return (ANSWER_FAIL("late", "Nobody waits for this answer any more"));

	return (ANSWER_OK_RAW("true"));
}

/* agent.where: THIS EXE'S WHOLE PATH, FOR AN AI APP'S SETTINGS */
static char *
	AGENT_WHERE(wv_value *ARGS)
{
	WCHAR	PATH[1024];
	S_JSON	JSON;
	DWORD	LENGTH;

	(void)ARGS;
	LENGTH = GetModuleFileNameW(NULL, PATH, 1024);

	if ((LENGTH == 0) || (LENGTH >= 1024))
		return (ANSWER_FAIL("path", "Unknown"));

	JSON_INIT(&JSON);
	JSON_WSTRING(&JSON, PATH);
	return (ANSWER_OK_JSON(&JSON));
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |               IN THE APP: THE PIPE'S SERVER              |  //\\  */
/* '""""' #==========================================================# '""""' */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |            THE HELPER: QUANTUM_PLAN.exe --mcp            |  \\//  */
/*   \/   #==========================================================#   \/   */
/* WHAT THE SEARCH FOR A PIPE KNOWS SO FAR */
struct	S_AGENT_LOOK
{
	HANDLE	PIPE;
	DWORD	LAST; /* THE PROCESS LOOKED AT LAST: IT HAS MORE WINDOWS */
};

/* EnumWindows GOES FROM THE FRONT TO THE BACK: THE FIRST PIPE THERE IS */
static BOOL CALLBACK
	LOCALFUNCTION__AGENT_LOOK(HWND WINDOW, LPARAM PARAMETER)
{
	struct S_AGENT_LOOK	*LOOK;
	WCHAR				NAME[64];
	HANDLE				PIPE;
	DWORD				PROCESS;
	int					TRY;

	LOOK = (struct S_AGENT_LOOK *)PARAMETER;
	PROCESS = 0;
	GetWindowThreadProcessId(WINDOW, &PROCESS);

	if ((PROCESS == 0) || (PROCESS == LOOK->LAST))
		return (TRUE);

	LOOK->LAST = PROCESS;
	LOCALFUNCTION__AGENT_PIPE_NAME(NAME, PROCESS);

	/* ITS THREAD MAY BE JUST TAKING SOMEBODY ELSE IN: BUSY FOR A MOMENT */
	for (TRY = 0; TRY < 20; TRY++)
	{
		PIPE = CreateFileW(
			NAME,
			GENERIC_READ | GENERIC_WRITE,
			0,
			NULL,
			OPEN_EXISTING,
			0,
			NULL
		);

		if (PIPE != INVALID_HANDLE_VALUE)
		{
			LOOK->PIPE = PIPE;
			return (FALSE);
		}

		if (GetLastError() != ERROR_PIPE_BUSY)
			return (TRUE);

		WaitNamedPipeW(NAME, 250);
	}

	return (TRUE);
}

/* THE PIPE OF THE QUANTUM PLAN THE USER LOOKED AT LAST, OR NULL */
static HANDLE
	LOCALFUNCTION__AGENT_FIND(void)
{
	struct S_AGENT_LOOK	LOOK;

	LOOK.PIPE = NULL;
	LOOK.LAST = 0;
	EnumWindows(&LOCALFUNCTION__AGENT_LOOK, (LPARAM)&LOOK);
	return (LOOK.PIPE);
}

/*
 * STARTS QUANTUM PLAN AND WAITS UNTIL IT LETS US IN. THE EXPLORER STARTS IT, AS
 * A DOUBLE CLICK DOES: STARTED BY US IT WOULD BELONG TO THE AI APP, CLOSE WITH
 * IT, AND MAY SEE ANOTHER SETTINGS FOLDER (AN APP FROM THE STORE HAS ITS OWN).
 */
static HANDLE
	LOCALFUNCTION__AGENT_LAUNCH(void)
{
	STARTUPINFOW		START;
	PROCESS_INFORMATION	MADE;
	WCHAR				EXE[1024];
	WCHAR				EXPLORER[MAX_PATH + 32];
	WCHAR				LINE[1400];
	HANDLE				PIPE;
	int					TRY;

	if (
		(GetModuleFileNameW(NULL, EXE, 1024) >= 1024) ||
		(GetWindowsDirectoryW(EXPLORER, MAX_PATH) >= MAX_PATH)
	)
		return (NULL);

	lstrcatW(EXPLORER, L"\\explorer.exe");
	lstrcpyW(LINE, L"\"");
	lstrcatW(LINE, EXPLORER);
	lstrcatW(LINE, L"\" \"");
	lstrcatW(LINE, EXE);
	lstrcatW(LINE, L"\"");
	memset(&START, 0, sizeof(START));
	START.cb = sizeof(START);

	if (
		!CreateProcessW(
			EXPLORER,
			LINE,
			NULL,
			NULL,
			FALSE,
			0,
			NULL,
			NULL,
			&START,
			&MADE
		)
	)
		return (NULL);

	CloseHandle(MADE.hThread);
	CloseHandle(MADE.hProcess);
	PIPE = NULL;

	for (TRY = 0; (TRY < 60) && (PIPE == NULL); TRY++)
	{
		Sleep(400);
		PIPE = LOCALFUNCTION__AGENT_FIND();
	}

	return (PIPE);
}

/* A TOOL: ITS RESULT, A NEW STRING */
static char *
	LOCALFUNCTION__AGENT_TOOL(wv_value *PARAMS, const char *CLIENT)
{
	struct S_AGENT_READER	READER;
	const char				*TOOL;
	char					*ARGS;
	char					*RESULT;
	const char				*LINE;
	HANDLE					PIPE;
	S_JSON					CALL;
	int						LAUNCH;

	TOOL = TEXT_OR(wv_string(wv_get(PARAMS, "name")), "");
	LAUNCH = (strcmp(TOOL, "open_project") == 0);
	PIPE = LOCALFUNCTION__AGENT_FIND();

	if (PIPE != NULL)
		LAUNCH = 0;
	else if (LAUNCH)
		PIPE = LOCALFUNCTION__AGENT_LAUNCH();

	if (PIPE == NULL)
		return (
			LOCALFUNCTION__AGENT_SORRY(
				"Quantum Plan does not answer. It is not open, or the user has"
				" not let AI in: that is a switch in Quantum Plan, Settings >"
				" AI. Tell the user. open_project starts Quantum Plan."
			)
		);

	ARGS = wv_json(wv_get(PARAMS, "arguments"));
	JSON_INIT(&CALL);
	JSON_OBJECT_BEGIN(&CALL);
	JSON_KEY(&CALL, "client");
	JSON_STRING(&CALL, CLIENT);
	JSON_KEY(&CALL, "tool");
	JSON_STRING(&CALL, TOOL);
	JSON_KEY(&CALL, "started");
	JSON_BOOL(&CALL, LAUNCH);
	JSON_KEY(&CALL, "args");

	if ((ARGS != NULL) && (ARGS[0] == '{'))
		JSON_RAW(&CALL, ARGS);
	else
		JSON_RAW(&CALL, "{}");

	JSON_OBJECT_END(&CALL);
	free(ARGS);
	memset(&READER, 0, sizeof(READER));
	READER.FROM = PIPE;
	RESULT = NULL;

	if (
		!CALL.FAILED &&
		LOCALFUNCTION__AGENT_WRITE(PIPE, JSON_TEXT(&CALL)) &&
		((LINE = LOCALFUNCTION__AGENT_LINE(&READER)) != NULL)
	)
		RESULT = _strdup(LINE);

	JSON_FREE(&CALL);
	free(READER.DATA);
	CloseHandle(PIPE);

	if (RESULT == NULL)
		RESULT = LOCALFUNCTION__AGENT_SORRY(
			"Quantum Plan was closed, or AI was turned off in its settings,"
			" before it answered."
		);

	return (RESULT);
}

/* "serverInfo": WHO WE ARE */
static void
	LOCALFUNCTION__AGENT_WHO(S_JSON *JSON)
{
	JSON_OBJECT_BEGIN(JSON);
	JSON_KEY(JSON, "name");
	JSON_STRING(JSON, "quantum_plan");
	JSON_KEY(JSON, "title");
	JSON_STRING(JSON, "Quantum Plan");
	JSON_KEY(JSON, "version");
	JSON_STRING(JSON, UPDATER_VERSION);
	JSON_OBJECT_END(JSON);
}

/*
 * THE LAST PART OF A RESULT. SINCE 2026-07-28 EACH ONE SAYS THAT IT IS WHOLE
 * AND WHO SENT IT; AN OLDER AI APP DOES NOT GET FIELDS IT DOES NOT KNOW.
 */
static void
	LOCALFUNCTION__AGENT_RESULT_END(S_JSON *JSON, int MODERN, int KEEP)
{
	if (MODERN)
	{
		JSON_KEY(JSON, "resultType");
		JSON_STRING(JSON, "complete");

		if (KEEP)
		{
			JSON_KEY(JSON, "ttlMs");
			JSON_INT(JSON, 3600000);
			JSON_KEY(JSON, "cacheScope");
			JSON_STRING(JSON, "public");
		}

		JSON_KEY(JSON, "_meta");
		JSON_OBJECT_BEGIN(JSON);
		JSON_KEY(JSON, "io.modelcontextprotocol/serverInfo");
		LOCALFUNCTION__AGENT_WHO(JSON);
		JSON_OBJECT_END(JSON);
	}

	JSON_OBJECT_END(JSON);
}

/* "error" OF AN ANSWER */
static void
	LOCALFUNCTION__AGENT_ERROR(S_JSON *JSON, int CODE, const char *TEXT)
{
	JSON_KEY(JSON, "error");
	JSON_OBJECT_BEGIN(JSON);
	JSON_KEY(JSON, "code");
	JSON_INT(JSON, CODE);
	JSON_KEY(JSON, "message");
	JSON_STRING(JSON, TEXT);
}

/* THE HANDSHAKE OF THE VERSIONS BEFORE 2026-07-28 */
static void
	LOCALFUNCTION__AGENT_HELLO(S_JSON *JSON, wv_value *PARAMS)
{
	static const char *const	KNOWN[] = {
		"2024-11-05", "2025-03-26", "2025-06-18", AGENT_LEGACY, NULL
	};
	const char	*WANTED;
	const char	*VERSION;
	int			INDEX;

	WANTED = TEXT_OR(wv_string(wv_get(PARAMS, "protocolVersion")), "");
	VERSION = AGENT_LEGACY;

	for (INDEX = 0; KNOWN[INDEX] != NULL; INDEX++)
		if (strcmp(KNOWN[INDEX], WANTED) == 0)
			VERSION = KNOWN[INDEX];

	JSON_KEY(JSON, "result");
	JSON_OBJECT_BEGIN(JSON);
	JSON_KEY(JSON, "protocolVersion");
	JSON_STRING(JSON, VERSION);
	JSON_KEY(JSON, "capabilities");
	JSON_RAW(JSON, "{\"tools\":{}}");
	JSON_KEY(JSON, "serverInfo");
	LOCALFUNCTION__AGENT_WHO(JSON);
	JSON_KEY(JSON, "instructions");
	JSON_STRING(JSON, G_AGENT_ABOUT);
	JSON_OBJECT_END(JSON);
}

/* ONE MESSAGE OF THE AI APP -> OUR ANSWER, OR NULL WHEN IT WANTS NONE */
static char *
	LOCALFUNCTION__AGENT_REPLY(const char *LINE, char *CLIENT, size_t SIZE)
{
	wv_value	*MESSAGE;
	wv_value	*PARAMS;
	wv_value	*META;
	const char	*METHOD;
	const char	*VERSION;
	const char	*NAME;
	char		*ID;
	char		*TOOL;
	char		*RESULT;
	S_JSON		JSON;
	int			MODERN;

	MESSAGE = wv_parse(LINE);
	METHOD = wv_string(wv_get(MESSAGE, "method"));
	ID = NULL;

	if (wv_get(MESSAGE, "id") != NULL)
		ID = wv_json(wv_get(MESSAGE, "id"));

	/* A NOTIFICATION, OR AN ANSWER TO SOMETHING WE NEVER ASK */
	if ((MESSAGE != NULL) && ((ID == NULL) || (METHOD == NULL)))
	{
		free(ID);
		wv_free(MESSAGE);
		return (NULL);
	}

	PARAMS = wv_get(MESSAGE, "params");
	META = wv_get(PARAMS, "_meta");
	VERSION = wv_string(
		wv_get(META, "io.modelcontextprotocol/protocolVersion")
	);
	MODERN = (VERSION != NULL);
	NAME = wv_string(
		wv_get(
			wv_get(META, "io.modelcontextprotocol/clientInfo"),
			"name"
		)
	);

	if (NAME == NULL)
		NAME = wv_string(wv_get(wv_get(PARAMS, "clientInfo"), "name"));

	if (NAME != NULL)
		snprintf(CLIENT, SIZE, "%s", NAME);

	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "jsonrpc");
	JSON_STRING(&JSON, "2.0");
	JSON_KEY(&JSON, "id");
	JSON_RAW(&JSON, TEXT_OR(ID, "null"));

	if (MESSAGE == NULL)
	{
		LOCALFUNCTION__AGENT_ERROR(&JSON, -32700, "This is not JSON");
		JSON_OBJECT_END(&JSON);
	}
	else if (MODERN && (strcmp(VERSION, AGENT_MODERN) != 0))
	{
		LOCALFUNCTION__AGENT_ERROR(
			&JSON,
			-32022,
			"Unsupported protocol version"
		);
		JSON_KEY(&JSON, "data");
		JSON_OBJECT_BEGIN(&JSON);
		JSON_KEY(&JSON, "supported");
		JSON_RAW(&JSON, "[\"" AGENT_MODERN "\"]");
		JSON_KEY(&JSON, "requested");
		JSON_STRING(&JSON, VERSION);
		JSON_OBJECT_END(&JSON);
		JSON_OBJECT_END(&JSON);
	}
	else if (strcmp(METHOD, "server/discover") == 0)
	{
		JSON_KEY(&JSON, "result");
		JSON_OBJECT_BEGIN(&JSON);
		JSON_KEY(&JSON, "supportedVersions");
		JSON_RAW(&JSON, "[\"" AGENT_MODERN "\"]");
		JSON_KEY(&JSON, "capabilities");
		JSON_RAW(&JSON, "{\"tools\":{}}");
		JSON_KEY(&JSON, "instructions");
		JSON_STRING(&JSON, G_AGENT_ABOUT);
		LOCALFUNCTION__AGENT_RESULT_END(&JSON, 1, 1);
	}
	else if (strcmp(METHOD, "initialize") == 0)
		LOCALFUNCTION__AGENT_HELLO(&JSON, PARAMS);
	else if (strcmp(METHOD, "ping") == 0)
	{
		JSON_KEY(&JSON, "result");
		JSON_RAW(&JSON, "{}");
	}
	else if (strcmp(METHOD, "tools/list") == 0)
	{
		JSON_KEY(&JSON, "result");
		JSON_OBJECT_BEGIN(&JSON);
		JSON_KEY(&JSON, "tools");
		JSON_RAW(&JSON, G_AGENT_TOOLS);
		LOCALFUNCTION__AGENT_RESULT_END(&JSON, MODERN, 1);
	}
	else if (strcmp(METHOD, "tools/call") == 0)
	{
		TOOL = LOCALFUNCTION__AGENT_TOOL(PARAMS, CLIENT);
		JSON_KEY(&JSON, "result");

		/* THE RESULT'S LAST "}" COMES AFTER WHAT WE ADD TO IT */
		if ((TOOL != NULL) && (strlen(TOOL) > 2))
		{
			TOOL[strlen(TOOL) - 1] = '\0';
			JSON_RAW(&JSON, TOOL);
			LOCALFUNCTION__AGENT_RESULT_END(&JSON, MODERN, 0);
		}
		else
			JSON_RAW(&JSON, "{\"content\":[],\"isError\":true}");

		free(TOOL);
	}
	else
	{
		LOCALFUNCTION__AGENT_ERROR(&JSON, -32601, "Unknown method");
		JSON_OBJECT_END(&JSON);
	}

	JSON_OBJECT_END(&JSON);
	RESULT = NULL;

	if (!JSON.FAILED)
		RESULT = _strdup(JSON_TEXT(&JSON));

	JSON_FREE(&JSON);
	free(ID);
	wv_free(MESSAGE);
	return (RESULT);
}

/* THE WHOLE LIFE OF THE HELPER: UNTIL THE AI APP CLOSES OUR INPUT */
static int
	AGENT_HELPER(void)
{
	struct S_AGENT_READER	READER;
	char					CLIENT[80];
	char					*LINE;
	char					*REPLY;
	HANDLE					OUTPUT;
	int						SENT;

	memset(&READER, 0, sizeof(READER));
	READER.FROM = GetStdHandle(STD_INPUT_HANDLE);
	OUTPUT = GetStdHandle(STD_OUTPUT_HANDLE);

	/* STARTED BY HAND: THERE IS NOBODY TO TALK TO */
	if (
		(READER.FROM == NULL) ||
		(READER.FROM == INVALID_HANDLE_VALUE) ||
		(OUTPUT == NULL) ||
		(OUTPUT == INVALID_HANDLE_VALUE)
	)
		return (1);

	CLIENT[0] = '\0';
	SENT = 1;

	while (SENT && ((LINE = LOCALFUNCTION__AGENT_LINE(&READER)) != NULL))
	{
		if (LINE[0] == '\0')
			continue ;

		REPLY = LOCALFUNCTION__AGENT_REPLY(LINE, CLIENT, sizeof(CLIENT));

		if (REPLY != NULL)
			SENT = LOCALFUNCTION__AGENT_WRITE(OUTPUT, REPLY);

		free(REPLY);
	}

	free(READER.DATA);
	return (0);
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |            THE HELPER: QUANTUM_PLAN.exe --mcp            |  //\\  */
/* '""""' #==========================================================# '""""' */

#endif /* !AGENT_H */
