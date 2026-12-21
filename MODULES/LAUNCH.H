/******************************************************************************\
# H - LAUNCH                                     #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/19 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/21 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                                  LAUNCH                                  |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| WHAT A DOUBLE CLICK OR A RIGHT CLICK STARTS: A COMMAND (INWAY -c PC-01), |*|
|*| REMOTE DESKTOP, A WEB PAGE (THE FIREWALL'S OR THE SWITCH'S) OR A SHARED  |*|
|*| FOLDER IN EXPLORER.                                                      |*|
|*|                                                                          |*|
|*| ONLY THESE PROGRAMS, NEVER ONE A TYPE FILE NAMES, AND EVERY VALUE THAT   |*|
|*| GOES ON A COMMAND LINE IS CHECKED CHARACTER BY CHARACTER: A PC NAME OR A |*|
|*| NOTE WITH "&" OR A QUOTE IN IT CAN NEVER START SOMETHING ELSE.           |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [PAGE (JAVASCRIPT)]                                                 : *|
|* : 1|                                                                     : *|
|* : 2| await qp.call("launch.command", {program: "INWAY",                  : *|
|* : 3|     args: "-c OFIS-PC"});                                           : *|
|* : 4| await qp.call("launch.rdp", {target: "10.40.0.10"});                : *|
|* : 5| await qp.call("launch.url", {url: "https://10.40.0.1"});            : *|
|* : 6| await qp.call("launch.folder", {path: "\\\\SERVER\\share"});        : *|
|* : 7|                                                                     : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef LAUNCH_H
#define LAUNCH_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "ANSWER.H"
/******* "^^^^^^^^"
 * static char	*ANSWER_FAIL(const char *, const char *);
 * static char	*ANSWER_FAIL_WINDOWS(const char *, const char *, DWORD);
 * static char	*ANSWER_OK_RAW(const char *);
 */
#include <shellapi.h>
/******* "^^^^^^^^^^"
 * HINSTANCE	ShellExecuteW(
 * 	HWND, LPCWSTR, LPCWSTR, LPCWSTR, LPCWSTR, INT
 * );
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* **************************** [v] CHECKS [v] ****************************** */
#define LAUNCH_MAX_NAME 64

/* 1 = A PC NAME OR AN ADDRESS: LETTERS, DIGITS, ".", "-", "_" */
static int
	LOCALFUNCTION__SAFE_HOST(const char *TEXT)
{
	size_t	INDEX;
	char	C;

	if ((TEXT == NULL) || (TEXT[0] == '\0') || (TEXT[0] == '-'))
		return (0);

	for (INDEX = 0; TEXT[INDEX] != '\0'; INDEX++)
	{
		C = TEXT[INDEX];

		if (INDEX >= LAUNCH_MAX_NAME)
			return (0);

		if (
			!((C >= 'A') && (C <= 'Z')) &&
			!((C >= 'a') && (C <= 'z')) &&
			!((C >= '0') && (C <= '9')) &&
			(C != '.') &&
			(C != '-') &&
			(C != '_')
		)
			return (0);
	}

	return (1);
}

/* 1 = THE FILE IS THERE */
static int
	LOCALFUNCTION__EXISTS(const WCHAR *PATH)
{
	DWORD	ATTRIBUTES;

	ATTRIBUTES = GetFileAttributesW(PATH);
	return (
		(ATTRIBUTES != INVALID_FILE_ATTRIBUTES) &&
		!(ATTRIBUTES & FILE_ATTRIBUTE_DIRECTORY)
	);
}

/*
 * WHERE INWAY.exe IS (A COMMAND NAMED "INWAY"): NEXT TO THIS EXE, THEN
 * WHERE "INWAY.exe -install" PUTS IT. 1 = FOUND (IN PATH, MAX_PATH).
 */
static int
	LOCALFUNCTION__FIND_INWAY(WCHAR *PATH)
{
	WCHAR	*SLASH;
	WCHAR	FOLDER[MAX_PATH];

	if (GetModuleFileNameW(NULL, PATH, MAX_PATH) != 0)
	{
		SLASH = wcsrchr(PATH, L'\\');

		if ((SLASH != NULL) && (SLASH - PATH + 11 < MAX_PATH))
		{
			wcscpy(SLASH + 1, L"INWAY.exe");

			if (LOCALFUNCTION__EXISTS(PATH))
				return (1);
		}
	}

	if (
		GetEnvironmentVariableW(L"ProgramFiles", FOLDER, MAX_PATH - 20) &&
		(swprintf(PATH, MAX_PATH, L"%ls\\INWAY\\INWAY.exe", FOLDER) > 0) &&
		LOCALFUNCTION__EXISTS(PATH)
	)
		return (1);

	if (
		GetEnvironmentVariableW(L"LOCALAPPDATA", FOLDER, MAX_PATH - 20) &&
		(swprintf(PATH, MAX_PATH, L"%ls\\INWAY\\INWAY.exe", FOLDER) > 0) &&
		LOCALFUNCTION__EXISTS(PATH)
	)
		return (1);

	return (0);
}

/* STARTS EXE WITH LINE (ITS WHOLE COMMAND LINE). 0 = WINDOWS SAID NO */
static int
	LOCALFUNCTION__START(const WCHAR *EXE, WCHAR *LINE)
{
	STARTUPINFOW		START;
	PROCESS_INFORMATION	PROCESS;

	memset(&START, 0, sizeof(START));
	START.cb = sizeof(START);

	if (
		!CreateProcessW(
			EXE, LINE, NULL, NULL, FALSE, 0, NULL, NULL, &START, &PROCESS
		)
	)
		return (0);

	CloseHandle(PROCESS.hThread);
	CloseHandle(PROCESS.hProcess);
	return (1);
}
/* **************************** [^] CHECKS [^] ****************************** */

/* ***************************** [v] LAUNCH [v] ***************************** */
/* launch.rdp {target}: WINDOWS' OWN REMOTE DESKTOP */
static char *
	LAUNCH_RDP(wv_value *ARGS)
{
	const char	*TARGET;
	WCHAR		SYSTEM[MAX_PATH];
	WCHAR		EXE[MAX_PATH];
	WCHAR		LINE[MAX_PATH + 128];
	WCHAR		*WIDE;

	TARGET = ARG_STRING(ARGS, "target");

	if (!LOCALFUNCTION__SAFE_HOST(TARGET))
		return (ANSWER_FAIL("args", "Not a PC name or an address"));

	if (GetSystemDirectoryW(SYSTEM, MAX_PATH - 16) == 0)
		return (ANSWER_FAIL_WINDOWS("start", "Remote Desktop", GetLastError()));

	swprintf(EXE, MAX_PATH, L"%ls\\mstsc.exe", SYSTEM);
	WIDE = UTF8_TO_WIDE(TARGET);

	if (WIDE == NULL)
		return (ANSWER_FAIL("memory", "Out of memory"));

	swprintf(LINE, MAX_PATH + 128, L"\"%ls\" /v:%ls", EXE, WIDE);
	free(WIDE);

	if (!LOCALFUNCTION__START(EXE, LINE))
		return (ANSWER_FAIL_WINDOWS("start", "Remote Desktop", GetLastError()));

	return (ANSWER_OK_RAW("true"));
}

/* launch.url {url}: ONLY http:// AND https://, IN THE DEFAULT BROWSER */
static char *
	LAUNCH_URL(wv_value *ARGS)
{
	const char	*URL;
	WCHAR		*WIDE;
	HINSTANCE	RESULT;

	URL = ARG_STRING(ARGS, "url");

	if (
		(URL == NULL) ||
		(strlen(URL) > 2000) ||
		(
			(_strnicmp(URL, "http://", 7) != 0) &&
			(_strnicmp(URL, "https://", 8) != 0)
		) ||
		(strpbrk(URL, " \"<>\r\n\t") != NULL)
	)
		return (ANSWER_FAIL("args", "Only http:// and https:// addresses"));

	WIDE = UTF8_TO_WIDE(URL);

	if (WIDE == NULL)
		return (ANSWER_FAIL("memory", "Out of memory"));

	RESULT = ShellExecuteW(NULL, L"open", WIDE, NULL, NULL, SW_SHOWNORMAL);
	free(WIDE);

	if ((INT_PTR)RESULT <= 32)
		return (ANSWER_FAIL("start", "The browser did not open"));

	return (ANSWER_OK_RAW("true"));
}

/* launch.folder {path}: A SHARED FOLDER (\\PC\SHARE) IN EXPLORER */
static char *
	LAUNCH_FOLDER(wv_value *ARGS)
{
	const char	*PATH;
	WCHAR		*WIDE;
	HINSTANCE	RESULT;

	PATH = ARG_STRING(ARGS, "path");

	if (
		(PATH == NULL) ||
		(strlen(PATH) > 512) ||
		(strncmp(PATH, "\\\\", 2) != 0) ||
		(strpbrk(PATH, "\"<>|*?\r\n\t") != NULL) ||
		(strstr(PATH, "..") != NULL)
	)
		return (ANSWER_FAIL("args", "Only shared folders (\\\\PC\\share)"));

	WIDE = UTF8_TO_WIDE(PATH);

	if (WIDE == NULL)
		return (ANSWER_FAIL("memory", "Out of memory"));

	RESULT = ShellExecuteW(NULL, L"explore", WIDE, NULL, NULL, SW_SHOWNORMAL);
	free(WIDE);

	if ((INT_PTR)RESULT <= 32)
		return (ANSWER_FAIL("start", "The folder did not open"));

	return (ANSWER_OK_RAW("true"));
}
/* ***************************** [^] LAUNCH [^] ***************************** */

/*
 * launch.command {program, args}: RUNS A PROGRAM WITH ITS ARGUMENTS, FOR AN
 * ACTION OF "command" KIND ("INWAY.exe" "-c PC-01"). A NAME WITHOUT A
 * FOLDER IS LOOKED FOR NEXT TO QUANTUM PLAN FIRST (AND "INWAY" WHERE
 * INWAY IS FOUND), THEN WHERE WINDOWS LOOKS (PATH, APP PATHS). THE PAGE
 * HAS ALREADY SHOWN THE WHOLE COMMAND AND ASKED BEFORE THE FIRST RUN.
 */
static char *
	LAUNCH_COMMAND(wv_value *ARGS)
{
	SHELLEXECUTEINFOW	RUN;
	const char			*PROGRAM;
	const char			*LINE;
	WCHAR				*WIDE_PROGRAM;
	WCHAR				*WIDE_LINE;
	WCHAR				FOUND[MAX_PATH];
	WCHAR				FOLDER[MAX_PATH];
	WCHAR				*SLASH;
	const WCHAR			*FILE;
	int					OK;

	PROGRAM = ARG_STRING(ARGS, "program");
	LINE = TEXT_OR(ARG_STRING(ARGS, "args"), "");

	if (
		(PROGRAM == NULL) ||
		(PROGRAM[0] == '\0') ||
		(strlen(PROGRAM) >= MAX_PATH) ||
		(strlen(LINE) > 4000) ||
		(strpbrk(PROGRAM, "\"<>|\r\n") != NULL) ||
		(strpbrk(LINE, "\r\n") != NULL)
	)
		return (ANSWER_FAIL("args", "Which program?"));

	WIDE_PROGRAM = UTF8_TO_WIDE(PROGRAM);
	WIDE_LINE = UTF8_TO_WIDE(LINE);

	if ((WIDE_PROGRAM == NULL) || (WIDE_LINE == NULL))
	{
		free(WIDE_PROGRAM);
		free(WIDE_LINE);
		return (ANSWER_FAIL("memory", "Out of memory"));
	}

	FILE = WIDE_PROGRAM;
	FOLDER[0] = L'\0';

	if (
		(wcschr(WIDE_PROGRAM, L'\\') == NULL) &&
		(wcschr(WIDE_PROGRAM, L'/') == NULL)
	)
	{
		if (
			(
				(lstrcmpiW(WIDE_PROGRAM, L"INWAY") == 0) ||
				(lstrcmpiW(WIDE_PROGRAM, L"INWAY.exe") == 0)
			) &&
			LOCALFUNCTION__FIND_INWAY(FOUND)
		)
			FILE = FOUND;
		else if (GetModuleFileNameW(NULL, FOUND, MAX_PATH) != 0)
		{
			SLASH = wcsrchr(FOUND, L'\\');

			if (
				(SLASH != NULL) &&
				((size_t)(SLASH - FOUND) + 1 + wcslen(WIDE_PROGRAM) < MAX_PATH)
			)
			{
				wcscpy(SLASH + 1, WIDE_PROGRAM);

				if (LOCALFUNCTION__EXISTS(FOUND))
					FILE = FOUND;
			}
		}
	}

	/* IT STARTS IN ITS OWN FOLDER */
	if ((FILE != WIDE_PROGRAM) || (wcschr(WIDE_PROGRAM, L'\\') != NULL))
	{
		wcscpy(FOLDER, FILE);
		SLASH = wcsrchr(FOLDER, L'\\');

		if (SLASH != NULL)
			*SLASH = L'\0';
		else
			FOLDER[0] = L'\0';
	}

	memset(&RUN, 0, sizeof(RUN));
	RUN.cbSize = sizeof(RUN);
	RUN.fMask = SEE_MASK_NOASYNC | SEE_MASK_FLAG_NO_UI;
	RUN.lpVerb = L"open";
	RUN.lpFile = FILE;

	if (WIDE_LINE[0] != L'\0')
		RUN.lpParameters = WIDE_LINE;

	if (FOLDER[0] != L'\0')
		RUN.lpDirectory = FOLDER;

	RUN.nShow = SW_SHOWNORMAL;
	OK = ShellExecuteExW(&RUN);
	free(WIDE_PROGRAM);
	free(WIDE_LINE);

	if (!OK)
		return (ANSWER_FAIL_WINDOWS("start", "Run", GetLastError()));

	return (ANSWER_OK_RAW("true"));
}

#endif /* !LAUNCH_H */
