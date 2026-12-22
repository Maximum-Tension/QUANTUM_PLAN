/******************************************************************************\
# H - SESSION                                    #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/22 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/22 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                         WORKING ON IT TOGETHER                           |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| PEOPLE WHO HAVE THE SAME PROJECT OPEN (FROM AN SMB SHARE) MEET IN A      |*|
|*| HIDDEN FOLDER NEXT TO IT: "\\SERVER\IT\.Kevser Carpet.qplan.session\".   |*|
|*| EACH ONE KEEPS ITS OWN SMALL FILES THERE (WHO IT IS, WHERE ITS CURSOR    |*|
|*| IS); THE OTHERS READ THEM. NO SERVER: THE SHARE ITSELF IS THE MEETING    |*|
|*| POINT. A WATCH ON THE FOLDER TELLS THE PAGE AT ONCE WHEN ONE CHANGES.    |*|
|*|                                                                          |*|
|*| THE FOLDER IS ALWAYS THE OPEN PROJECT'S: THE PAGE NAMES ONLY A FILE IN   |*|
|*| IT (LETTERS, DIGITS, "_", "-", "."), NEVER A PATH.                       |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [PAGE (JAVASCRIPT)]                                                 : *|
|* : 1|                                                                     : *|
|* : 2| await qp.call("session.join", {});            THE FOLDER, WATCHED   : *|
|* : 3| await qp.call("session.put", {name, text});   ONE OF OUR FILES      : *|
|* : 4| await qp.call("session.get", {name});         ANYONE'S FILE         : *|
|* : 5| await qp.call("session.list", {});            [{name, time}]        : *|
|* : 6| await qp.call("session.drop", {name});        ONE OF OURS GOES      : *|
|* : 7| await qp.call("session.leave", {});           THE WATCH STOPS       : *|
|* : 8| window.webview.on("session", fn);             SOMETHING CHANGED     : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef SESSION_H
#define SESSION_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "ANSWER.H"
/******* "^^^^^^^^"
 * static char	*ANSWER_FAIL(const char *, const char *);
 * static char	*ANSWER_FAIL_WINDOWS(const char *, const char *, DWORD);
 * static char	*ANSWER_OK_RAW(const char *);
 * static char	*ANSWER_OK_JSON(S_JSON *);
 */
#include "PROJECT.H"
/******* "^^^^^^^^^"
 * struct S_PROJECT	G_PROJECT;
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] STATE [v] ****************************** */
#define SESSION_MAX_TEXT 0X100000 /* 1 MB: ONE FILE OF THE SESSION */
#define SESSION_MAX_NAME 64

struct	S_SESSION
{
	CRITICAL_SECTION	LOCK;
	int					READY; /* LOCK IS SET UP */
	WCHAR				DIR[1100]; /* THE SESSION FOLDER, "" WHEN NOT JOINED */
	HANDLE				WATCH; /* THE FOLDER, OPEN FOR ITS CHANGES */
	HANDLE				STOP; /* SET: THE WATCH ENDS */
	HANDLE				THREAD;
};

/* WHAT THE WATCH'S THREAD GETS; IT KEEPS ITS OWN COPY OF THE HANDLES */
struct	S_SESSION_WATCH
{
	HANDLE	WATCH;
	HANDLE	STOP;
};

static struct S_SESSION	G_SESSION;

/*
 * MAIN.C SETS IT: TELLS THE PAGE ("session" EVENT) THAT THE FOLDER CHANGED.
 * CALLED ON THE WATCH'S OWN THREAD; IT HAS TO HAND IT TO THE UI THREAD.
 */
static void	(*G_SESSION_CHANGED)(void);
/* ***************************** [^] STATE [^] ****************************** */

/* ***************************** [v] HELPERS [v] **************************** */
static void
	LOCALFUNCTION__SESSION_READY(void)
{
	if (G_SESSION.READY)
		return ;

	InitializeCriticalSection(&G_SESSION.LOCK);
	G_SESSION.READY = 1;
}

/* A FILE NAME THE PAGE MAY USE: 1 TO 64 OF A-Z a-z 0-9 _ - . (NEVER "..") */
static int
	LOCALFUNCTION__SESSION_NAME_OK(const char *NAME)
{
	size_t	AT;

	if ((NAME == NULL) || (NAME[0] == '\0') || (NAME[0] == '.'))
		return (0);

	if (strstr(NAME, "..") != NULL)
		return (0);

	for (AT = 0; NAME[AT] != '\0'; AT++)
	{
		const char	C = NAME[AT];

		if (AT >= SESSION_MAX_NAME)
			return (0);

		if (
			!((C >= 'a') && (C <= 'z')) &&
			!((C >= 'A') && (C <= 'Z')) &&
			!((C >= '0') && (C <= '9')) &&
			(C != '_') &&
			(C != '-') &&
			(C != '.')
		)
			return (0);
	}

	return (1);
}

/* THE SESSION FOLDER OF THE OPEN PROJECT: "<ITS FOLDER>\.<ITS NAME>.session" */
static int
	LOCALFUNCTION__SESSION_DIR_OF(WCHAR *OUT_DIR, size_t CAP)
{
	WCHAR	PATH[1024];
	WCHAR	*SLASH;
	int		OPEN;

	EnterCriticalSection(&G_PROJECT.LOCK);
	OPEN = G_PROJECT.OPEN;
	lstrcpynW(PATH, G_PROJECT.PATH, 1024);
	LeaveCriticalSection(&G_PROJECT.LOCK);

	if (!OPEN || (PATH[0] == L'\0'))
		return (0);

	SLASH = wcsrchr(PATH, L'\\');

	if (SLASH == NULL)
		return (0);

	*SLASH = L'\0';

	if (
		_snwprintf(OUT_DIR, CAP, L"%ls\\.%ls.session", PATH, SLASH + 1) < 0
	)
		return (0);

	OUT_DIR[CAP - 1] = L'\0';
	return (1);
}

/* "<SESSION FOLDER>\NAME" (NAME ALREADY CHECKED), FALSE WHEN NOT JOINED */
static int
	LOCALFUNCTION__SESSION_FILE(const char *NAME, WCHAR *OUT_PATH, size_t CAP)
{
	WCHAR	*WIDE;
	int		OK;

	WIDE = UTF8_TO_WIDE(NAME);

	if (WIDE == NULL)
		return (0);

	EnterCriticalSection(&G_SESSION.LOCK);
	OK = (G_SESSION.DIR[0] != L'\0') &&
		(_snwprintf(OUT_PATH, CAP, L"%ls\\%ls", G_SESSION.DIR, WIDE) >= 0);
	LeaveCriticalSection(&G_SESSION.LOCK);
	OUT_PATH[CAP - 1] = L'\0';
	free(WIDE);
	return (OK);
}

/*
 * THE WATCH: WAITS FOR ANY CHANGE IN THE FOLDER AND SAYS SO. A SHARE TELLS
 * IT TOO (SMB CHANGE NOTIFY). THE READ IS OVERLAPPED, SO THE THREAD WAITS ON
 * IT AND ON THE STOP EVENT TOGETHER; ON STOP IT CANCELS ITS OWN READ WITH
 * CancelIo (CancelIo IS VISTA+ AND NOT IN EVERY MINGW LIBRARY).
 */
static DWORD WINAPI
	LOCALFUNCTION__SESSION_WATCH(LPVOID PARAMETER)
{
	struct S_SESSION_WATCH	*W;
	BYTE					BUFFER[4096];
	OVERLAPPED				OV;
	HANDLE					WAIT[2];
	DWORD					DONE;

	W = (struct S_SESSION_WATCH *)PARAMETER;
	memset(&OV, 0, sizeof(OV));
	OV.hEvent = CreateEventW(NULL, TRUE, FALSE, NULL);

	if (OV.hEvent == NULL)
	{
		free(W);
		return (0);
	}

	WAIT[0] = W->STOP;
	WAIT[1] = OV.hEvent;

	for (;;)
	{
		ResetEvent(OV.hEvent);

		if (
			!ReadDirectoryChangesW(
				W->WATCH,
				BUFFER,
				sizeof(BUFFER),
				FALSE,
				FILE_NOTIFY_CHANGE_FILE_NAME | FILE_NOTIFY_CHANGE_LAST_WRITE |
				FILE_NOTIFY_CHANGE_SIZE,
				NULL,
				&OV,
				NULL
			)
		)
			break ;

		if (
			WaitForMultipleObjects(2, WAIT, FALSE, INFINITE) !=
			WAIT_OBJECT_0 + 1
		)
		{
			CancelIo(W->WATCH);
			GetOverlappedResult(W->WATCH, &OV, &DONE, TRUE);
			break ;
		}

		if (!GetOverlappedResult(W->WATCH, &OV, &DONE, FALSE))
			break ;

		if (G_SESSION_CHANGED != NULL)
			G_SESSION_CHANGED();
	}

	CloseHandle(OV.hEvent);
	free(W);
	return (0);
}

/* STOPS THE WATCH AND FORGETS THE FOLDER */
static void
	LOCALFUNCTION__SESSION_STOP(void)
{
	HANDLE	WATCH;
	HANDLE	STOP;
	HANDLE	THREAD;

	EnterCriticalSection(&G_SESSION.LOCK);
	WATCH = G_SESSION.WATCH;
	STOP = G_SESSION.STOP;
	THREAD = G_SESSION.THREAD;
	G_SESSION.WATCH = NULL;
	G_SESSION.STOP = NULL;
	G_SESSION.THREAD = NULL;
	G_SESSION.DIR[0] = L'\0';
	LeaveCriticalSection(&G_SESSION.LOCK);

	if (STOP != NULL)
		SetEvent(STOP);

	/* A THREAD STILL STUCK AFTER 2 S KEEPS ITS HANDLES: NEVER CLOSED UNDER IT */
	if ((THREAD != NULL) && (WaitForSingleObject(THREAD, 2000) != WAIT_OBJECT_0))
	{
		CloseHandle(THREAD);
		return ;
	}

	if (THREAD != NULL)
		CloseHandle(THREAD);

	if (STOP != NULL)
		CloseHandle(STOP);

	if (WATCH != NULL)
		CloseHandle(WATCH);
}
/* ***************************** [^] HELPERS [^] **************************** */

/* **************************** [v] COMMANDS [v] **************************** */
/* session.join: THE PROJECT'S SESSION FOLDER IS MADE (HIDDEN) AND WATCHED */
static char *
	SESSION_JOIN(wv_value *ARGS)
{
	WCHAR	DIR[1100];
	HANDLE	WATCH;

	(void)ARGS;
	LOCALFUNCTION__SESSION_READY();

	if (!LOCALFUNCTION__SESSION_DIR_OF(DIR, 1100))
		return (ANSWER_FAIL("closed", "No project is open"));

	LOCALFUNCTION__SESSION_STOP();

	if (
		!CreateDirectoryW(DIR, NULL) &&
		(GetLastError() != ERROR_ALREADY_EXISTS)
	)
		return (
			ANSWER_FAIL_WINDOWS("folder", "CreateDirectory", GetLastError())
		);

	SetFileAttributesW(DIR, FILE_ATTRIBUTE_HIDDEN);
	WATCH = CreateFileW(
		DIR,
		FILE_LIST_DIRECTORY,
		FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
		NULL,
		OPEN_EXISTING,
		FILE_FLAG_BACKUP_SEMANTICS | FILE_FLAG_OVERLAPPED,
		NULL
	);
	EnterCriticalSection(&G_SESSION.LOCK);
	lstrcpynW(G_SESSION.DIR, DIR, 1100);

	/* NO WATCH (AN OLD SHARE): THE PAGE STILL LOOKS NOW AND THEN */
	if (WATCH != INVALID_HANDLE_VALUE)
	{
		struct S_SESSION_WATCH	*W;

		W = (struct S_SESSION_WATCH *)malloc(sizeof(*W));
		G_SESSION.WATCH = WATCH;
		G_SESSION.STOP = CreateEventW(NULL, TRUE, FALSE, NULL);

		if ((W != NULL) && (G_SESSION.STOP != NULL))
		{
			W->WATCH = WATCH;
			W->STOP = G_SESSION.STOP;
			G_SESSION.THREAD = CreateThread(
				NULL,
				0,
				&LOCALFUNCTION__SESSION_WATCH,
				W,
				0,
				NULL
			);
		}

		if (G_SESSION.THREAD == NULL)
		{
			free(W);
			WATCH = INVALID_HANDLE_VALUE;
		}
	}

	LeaveCriticalSection(&G_SESSION.LOCK);

	if (WATCH == INVALID_HANDLE_VALUE)
		return (ANSWER_OK_RAW("{\"watch\":false}"));

	return (ANSWER_OK_RAW("{\"watch\":true}"));
}

/*
 * session.put {name, text}: ONE OF OUR FILES, WRITTEN WHOLE: A TEMPORARY ONE
 * FIRST, THEN RENAMED, SO NOBODY READS IT HALF WRITTEN.
 */
static char *
	SESSION_PUT(wv_value *ARGS)
{
	const char	*NAME;
	const char	*TEXT;
	WCHAR		PATH[1200];
	WCHAR		TEMP[1240];
	HANDLE		FILE;
	DWORD		DONE;
	size_t		LENGTH;
	BOOL		OK;

	LOCALFUNCTION__SESSION_READY();
	NAME = ARG_STRING(ARGS, "name");
	TEXT = TEXT_OR(ARG_STRING(ARGS, "text"), "");
	LENGTH = strlen(TEXT);

	if (!LOCALFUNCTION__SESSION_NAME_OK(NAME) || (LENGTH > SESSION_MAX_TEXT))
		return (ANSWER_FAIL("args", "Not a session file"));

	if (!LOCALFUNCTION__SESSION_FILE(NAME, PATH, 1200))
		return (ANSWER_FAIL("closed", "Not in a session"));

	_snwprintf(TEMP, 1240, L"%ls.%lu.tmp", PATH, GetCurrentProcessId());
	TEMP[1239] = L'\0';
	FILE = CreateFileW(
		TEMP,
		GENERIC_WRITE,
		0,
		NULL,
		CREATE_ALWAYS,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (FILE == INVALID_HANDLE_VALUE)
		return (ANSWER_FAIL_WINDOWS("write", "Create", GetLastError()));

	OK = WriteFile(FILE, TEXT, (DWORD)LENGTH, &DONE, NULL) &&
		(DONE == (DWORD)LENGTH);
	CloseHandle(FILE);

	if (!OK || !MoveFileExW(TEMP, PATH, MOVEFILE_REPLACE_EXISTING))
	{
		DeleteFileW(TEMP);
		return (ANSWER_FAIL("write", "The session file could not be written"));
	}

	return (ANSWER_OK_RAW("true"));
}

/* session.get {name}: ANYONE'S FILE OF THE SESSION, AS TEXT */
static char *
	SESSION_GET(wv_value *ARGS)
{
	const char	*NAME;
	WCHAR		PATH[1200];
	HANDLE		FILE;
	DWORD		SIZE;
	DWORD		DONE;
	char		*TEXT;
	S_JSON		JSON;

	LOCALFUNCTION__SESSION_READY();
	NAME = ARG_STRING(ARGS, "name");

	if (!LOCALFUNCTION__SESSION_NAME_OK(NAME))
		return (ANSWER_FAIL("args", "Not a session file"));

	if (!LOCALFUNCTION__SESSION_FILE(NAME, PATH, 1200))
		return (ANSWER_FAIL("closed", "Not in a session"));

	FILE = CreateFileW(
		PATH,
		GENERIC_READ,
		FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (FILE == INVALID_HANDLE_VALUE)
		return (ANSWER_FAIL("gone", "No such session file"));

	SIZE = GetFileSize(FILE, NULL);

	if ((SIZE == INVALID_FILE_SIZE) || (SIZE > SESSION_MAX_TEXT))
	{
		CloseHandle(FILE);
		return (ANSWER_FAIL("size", "The session file is too big"));
	}

	TEXT = (char *)malloc(SIZE + 1);

	if ((TEXT == NULL) || !ReadFile(FILE, TEXT, SIZE, &DONE, NULL))
	{
		CloseHandle(FILE);
		free(TEXT);
		return (ANSWER_FAIL("read", "The session file could not be read"));
	}

	CloseHandle(FILE);
	TEXT[DONE] = '\0';
	JSON_INIT(&JSON);
	JSON_STRING(&JSON, TEXT);
	free(TEXT);
	return (ANSWER_OK_JSON(&JSON));
}

/* session.list: EVERY FILE OF THE SESSION, [{name, time}] (MS SINCE 1970) */
static char *
	SESSION_LIST(wv_value *ARGS)
{
	WIN32_FIND_DATAW	FOUND;
	WCHAR				PATTERN[1200];
	HANDLE				FIND;
	S_JSON				JSON;
	char				*NAME;
	int					OK;

	(void)ARGS;
	LOCALFUNCTION__SESSION_READY();
	EnterCriticalSection(&G_SESSION.LOCK);
	OK = (G_SESSION.DIR[0] != L'\0') &&
		(_snwprintf(PATTERN, 1200, L"%ls\\*", G_SESSION.DIR) >= 0);
	LeaveCriticalSection(&G_SESSION.LOCK);

	if (!OK)
		return (ANSWER_FAIL("closed", "Not in a session"));

	PATTERN[1199] = L'\0';
	JSON_INIT(&JSON);
	JSON_ARRAY_BEGIN(&JSON);
	FIND = FindFirstFileW(PATTERN, &FOUND);

	if (FIND != INVALID_HANDLE_VALUE)
	{
		do
		{
			unsigned long long	TIME;

			if (FOUND.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY)
				continue ;

			NAME = WIDE_TO_UTF8(FOUND.cFileName);

			/* A HALF WRITTEN ONE (ITS .tmp) IS NOT LISTED */
			if (
				(NAME != NULL) &&
				LOCALFUNCTION__SESSION_NAME_OK(NAME) &&
				(strstr(NAME, ".tmp") == NULL)
			)
			{
				TIME = ((unsigned long long)FOUND.ftLastWriteTime.dwHighDateTime
					<< 32) | FOUND.ftLastWriteTime.dwLowDateTime;
				JSON_OBJECT_BEGIN(&JSON);
				JSON_KEY(&JSON, "name");
				JSON_STRING(&JSON, NAME);
				JSON_KEY(&JSON, "time");
				JSON_INT(
					&JSON,
					(long long)(TIME / 10000ULL - 11644473600000ULL)
				);
				JSON_OBJECT_END(&JSON);
			}

			free(NAME);
		}
		while (FindNextFileW(FIND, &FOUND));

		FindClose(FIND);
	}

	JSON_ARRAY_END(&JSON);
	return (ANSWER_OK_JSON(&JSON));
}

/* session.drop {name}: ONE OF OUR FILES GOES (WHEN WE LEAVE) */
static char *
	SESSION_DROP(wv_value *ARGS)
{
	const char	*NAME;
	WCHAR		PATH[1200];

	LOCALFUNCTION__SESSION_READY();
	NAME = ARG_STRING(ARGS, "name");

	if (
		!LOCALFUNCTION__SESSION_NAME_OK(NAME) ||
		!LOCALFUNCTION__SESSION_FILE(NAME, PATH, 1200)
	)
		return (ANSWER_FAIL("args", "Not a session file"));

	DeleteFileW(PATH);
	return (ANSWER_OK_RAW("true"));
}

/* session.leave: THE WATCH STOPS (THE PROJECT CLOSES) */
static char *
	SESSION_LEAVE(wv_value *ARGS)
{
	(void)ARGS;
	LOCALFUNCTION__SESSION_READY();
	LOCALFUNCTION__SESSION_STOP();
	return (ANSWER_OK_RAW("true"));
}
/* **************************** [^] COMMANDS [^] **************************** */

#endif /* !SESSION_H */
