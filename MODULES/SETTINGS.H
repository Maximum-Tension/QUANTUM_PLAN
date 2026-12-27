/******************************************************************************\
# H - SETTINGS                                   #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/19 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/27 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                                 SETTINGS                                 |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| WHAT THE SETTINGS TAB CHANGES, KEPT FOR THE WINDOWS USER IN              |*|
|*| HKEY_CURRENT_USER\SOFTWARE\MAXIMUM TENSION\QUANTUM_PLAN. A VALUE THAT IS |*|
|*| NOT THERE IS ITS DEFAULT: GLASS ON, UPDATES ON, THE LANGUAGE OF WINDOWS. |*|
|*| IT ALSO KEEPS WHERE THE WINDOW WAS AND HOW BIG, AND ONE TEXT THAT ONLY   |*|
|*| THE PAGE READS ("Page": THE THEME, THE LAST PROJECTS).                   |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [C LANGUAGE]                                                        : *|
|* : 1|                                                                     : *|
|* : 2| SETTINGS_LOAD();                                                    : *|
|* : 3| SETTINGS_SET("glass", "0");                                         : *|
|* : 4| SETTINGS_SET("language", "tr");                                     : *|
|* : 5| SETTINGS_JSON(&JSON);                                               : *|
|* : 6| SETTINGS_PAGE_SET("{\"recent\":[]}");                               : *|
|* : 7| SETTINGS_WINDOW_RESTORE(HWND, 800, 500);                            : *|
|* : 8| SETTINGS_WINDOW_SAVE(HWND);                                         : *|
|* : 9|                                                                     : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef SETTINGS_H
#define SETTINGS_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "../SHARED/COMMON.H"
/******* """"""""""
 * typedef		S_JSON;
 * static void	JSON_OBJECT_BEGIN(S_JSON *);
 * static void	JSON_OBJECT_END(S_JSON *);
 * static void	JSON_KEY(S_JSON *, const char *);
 * static void	JSON_BOOL(S_JSON *, int);
 * static void	JSON_STRING(S_JSON *, const char *);
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] STATE [v] ****************************** */
#define LOCALMACRO__KEY L"Software\\Maximum Tension\\QUANTUM_PLAN"

typedef struct S_SETTINGS
{
	int		GLASS; /* THE COMPOSITOR'S GLASS BEHIND THE FRAME */
	int		UPDATES; /* LOOK FOR A NEW VERSION AT START */
	char	LANGUAGE[8]; /* "" (WINDOWS' LANGUAGE), "en" OR "tr" */
}	S_SETTINGS;

static S_SETTINGS	G_SETTINGS = {1, 1, ""};
/* ***************************** [^] STATE [^] ****************************** */

/* **************************** [v] REGISTRY [v] **************************** */
/* A DWORD VALUE, OR FALLBACK WHEN IT IS NOT THERE */
static int
	LOCALFUNCTION__SETTINGS_NUMBER(HKEY KEY, const WCHAR *NAME, int FALLBACK)
{
	DWORD	VALUE;
	DWORD	TYPE;
	DWORD	SIZE;

	SIZE = sizeof(VALUE);

	if (
		(
			RegQueryValueExW(
				KEY, NAME, NULL, &TYPE, (BYTE *)&VALUE, &SIZE
			) != ERROR_SUCCESS
		) ||
		(TYPE != REG_DWORD)
	)
		return (FALLBACK);

	return (VALUE != 0);
}

/* "en" OR "tr" ONLY: ANYTHING ELSE IS WINDOWS' LANGUAGE ("") */
static void
	LOCALFUNCTION__SETTINGS_LANGUAGE(char *LANGUAGE, const char *TEXT)
{
	LANGUAGE[0] = '\0';

	if ((strcmp(TEXT, "en") == 0) || (strcmp(TEXT, "tr") == 0))
		snprintf(LANGUAGE, 8, "%s", TEXT);
}

static void
	SETTINGS_LOAD(void)
{
	HKEY	KEY;
	WCHAR	WIDE[8];
	char	TEXT[8];
	DWORD	TYPE;
	DWORD	SIZE;

	if (
		RegOpenKeyExW(
			HKEY_CURRENT_USER, LOCALMACRO__KEY, 0, KEY_READ, &KEY
		) != ERROR_SUCCESS
	)
		return ;

	G_SETTINGS.GLASS = LOCALFUNCTION__SETTINGS_NUMBER(KEY, L"Glass", 1);
	G_SETTINGS.UPDATES = LOCALFUNCTION__SETTINGS_NUMBER(KEY, L"Updates", 1);
	SIZE = sizeof(WIDE) - sizeof(WCHAR);
	memset(WIDE, 0, sizeof(WIDE));

	if (
		(
			RegQueryValueExW(
				KEY, L"Language", NULL, &TYPE, (BYTE *)WIDE, &SIZE
			) == ERROR_SUCCESS
		) &&
		(TYPE == REG_SZ)
	)
	{
		WideCharToMultiByte(
			CP_UTF8,
			0,
			WIDE,
			-1,
			TEXT,
			sizeof(TEXT),
			NULL,
			NULL
		);
		TEXT[sizeof(TEXT) - 1] = '\0';
		LOCALFUNCTION__SETTINGS_LANGUAGE(G_SETTINGS.LANGUAGE, TEXT);
	}

	RegCloseKey(KEY);
}

/* SAVES ONE VALUE. 0 = ITS KEY COULD NOT BE WRITTEN */
static int
	LOCALFUNCTION__SETTINGS_SAVE(
		const WCHAR *NAME,
		DWORD TYPE,
		const void *DATA,
		DWORD SIZE
	)
{
	HKEY	KEY;
	LONG	STATUS;

	if (
		RegCreateKeyExW(
			HKEY_CURRENT_USER,
			LOCALMACRO__KEY,
			0,
			NULL,
			0,
			KEY_SET_VALUE,
			NULL,
			&KEY,
			NULL
		) != ERROR_SUCCESS
	)
		return (0);

	STATUS = RegSetValueExW(KEY, NAME, 0, TYPE, (const BYTE *)DATA, SIZE);
	RegCloseKey(KEY);
	return (STATUS == ERROR_SUCCESS);
}
/* **************************** [^] REGISTRY [^] **************************** */

/* ****************************** [v] API [v] ******************************* */
/*
# NAME: "glass", "updates" (VALUE "1" OR "0") OR "language" ("",
# "en", "tr"). 1 = SAVED, 0 = AN UNKNOWN NAME OR THE REGISTRY SAID NO
*/
static int
	SETTINGS_SET(const char *NAME, const char *VALUE)
{
	DWORD	NUMBER;
	WCHAR	WIDE[8];
	int		INDEX;

	NUMBER = (strcmp(VALUE, "0") != 0);

	if (strcmp(NAME, "glass") == 0)
	{
		G_SETTINGS.GLASS = (int)NUMBER;
		return (LOCALFUNCTION__SETTINGS_SAVE(
			L"Glass",
			REG_DWORD,
			&NUMBER,
			sizeof(NUMBER)
		));
	}

	if (strcmp(NAME, "updates") == 0)
	{
		G_SETTINGS.UPDATES = (int)NUMBER;
		return (LOCALFUNCTION__SETTINGS_SAVE(
			L"Updates",
			REG_DWORD,
			&NUMBER,
			sizeof(NUMBER)
		));
	}

	if (strcmp(NAME, "language") != 0)
		return (0);

	LOCALFUNCTION__SETTINGS_LANGUAGE(G_SETTINGS.LANGUAGE, VALUE);

	for (INDEX = 0; G_SETTINGS.LANGUAGE[INDEX] != '\0'; INDEX++)
		WIDE[INDEX] = (WCHAR)G_SETTINGS.LANGUAGE[INDEX];

	WIDE[INDEX] = L'\0';
	return (LOCALFUNCTION__SETTINGS_SAVE(
		L"Language",
		REG_SZ,
		WIDE,
		(DWORD)((INDEX + 1) * sizeof(WCHAR))
	));
}

/* {"glass":..,"updates":..,"language":"","windows":"tr"} */
static void
	SETTINGS_JSON(S_JSON *JSON)
{
	JSON_OBJECT_BEGIN(JSON);
	JSON_KEY(JSON, "glass");
	JSON_BOOL(JSON, G_SETTINGS.GLASS);
	JSON_KEY(JSON, "updates");
	JSON_BOOL(JSON, G_SETTINGS.UPDATES);
	JSON_KEY(JSON, "language");
	JSON_STRING(JSON, G_SETTINGS.LANGUAGE);
	/* WINDOWS' OWN LANGUAGE, FOR "AUTOMATIC" */
	JSON_KEY(JSON, "windows");

	if (PRIMARYLANGID(GetUserDefaultUILanguage()) == LANG_TURKISH)
		JSON_STRING(JSON, "tr");
	else
		JSON_STRING(JSON, "en");

	JSON_OBJECT_END(JSON);
}
/* ****************************** [^] API [^] ******************************* */

/* ************************* [v] THE PAGE'S OWN [v] ************************* */
/*
 * WHAT ONLY THE PAGE READS (THE THEME, THE LAST PROJECTS, THE ANIMATIONS
 * SETTING ...), AS ONE JSON TEXT IN "Page" (REG_SZ). NEVER A
 * PASSWORD: THOSE LIVE IN THE PROJECT'S VAULT.
 */
#define SETTINGS_PAGE_MAX 65536

/* THE TEXT INTO THE JSON AS A STRING, OR null WHEN THERE IS NONE */
static void
	SETTINGS_PAGE_JSON(S_JSON *JSON)
{
	HKEY	KEY;
	WCHAR	*WIDE;
	DWORD	TYPE;
	DWORD	SIZE;

	if (
		RegOpenKeyExW(
			HKEY_CURRENT_USER, LOCALMACRO__KEY, 0, KEY_READ, &KEY
		) != ERROR_SUCCESS
	)
	{
		JSON_NULL(JSON);
		return ;
	}

	WIDE = (WCHAR *)calloc(SETTINGS_PAGE_MAX + 1, sizeof(WCHAR));
	SIZE = SETTINGS_PAGE_MAX * sizeof(WCHAR);

	if (
		(WIDE != NULL) &&
		(
			RegQueryValueExW(
				KEY, L"Page", NULL, &TYPE, (BYTE *)WIDE, &SIZE
			) == ERROR_SUCCESS
		) &&
		(TYPE == REG_SZ)
	)
		JSON_WSTRING(JSON, WIDE);
	else
		JSON_NULL(JSON);

	free(WIDE);
	RegCloseKey(KEY);
}

/* 1 = THE PAGE'S OWN SETTINGS HAVE THIS TEXT IN THEM (BEFORE THE PAGE IS UP) */
static int
	SETTINGS_PAGE_HAS(const WCHAR *TEXT)
{
	HKEY	KEY;
	WCHAR	*WIDE;
	DWORD	TYPE;
	DWORD	SIZE;
	int		HAS;

	if (
		RegOpenKeyExW(
			HKEY_CURRENT_USER, LOCALMACRO__KEY, 0, KEY_READ, &KEY
		) != ERROR_SUCCESS
	)
		return (0);

	WIDE = (WCHAR *)calloc(SETTINGS_PAGE_MAX + 1, sizeof(WCHAR));
	SIZE = SETTINGS_PAGE_MAX * sizeof(WCHAR);
	HAS = (
		(WIDE != NULL) &&
		(
			RegQueryValueExW(
				KEY, L"Page", NULL, &TYPE, (BYTE *)WIDE, &SIZE
			) == ERROR_SUCCESS
		) &&
		(TYPE == REG_SZ) &&
		(wcsstr(WIDE, TEXT) != NULL)
	);
	free(WIDE);
	RegCloseKey(KEY);
	return (HAS);
}

/* 1 = SAVED */
static int
	SETTINGS_PAGE_SET(const char *TEXT)
{
	WCHAR	*WIDE;
	int		OK;

	WIDE = UTF8_TO_WIDE(TEXT);

	if ((WIDE == NULL) || (wcslen(WIDE) >= SETTINGS_PAGE_MAX))
	{
		free(WIDE);
		return (0);
	}

	OK = LOCALFUNCTION__SETTINGS_SAVE(
		L"Page",
		REG_SZ,
		WIDE,
		(DWORD)((wcslen(WIDE) + 1) * sizeof(WCHAR))
	);
	free(WIDE);
	return (OK);
}
/* ************************* [^] THE PAGE'S OWN [^] ************************* */

/* *********************** [v] THE WINDOW'S PLACE [v] *********************** */
/*
# "Window" (REG_BINARY): LEFT, TOP, RIGHT, BOTTOM OF THE NORMAL (NOT
# MAXIMIZED) WINDOW, AS GetWindowPlacement GIVES THEM, AND 1 WHEN IT WAS
# MAXIMIZED. SAVED AFTER EVERY MOVE OR RESIZE AND WHEN IT CLOSES.
*/
static void
	SETTINGS_WINDOW_SAVE(HWND WINDOW)
{
	WINDOWPLACEMENT	PLACE;
	LONG			VALUES[5];

	PLACE.length = sizeof(PLACE);

	if ((WINDOW == NULL) || !GetWindowPlacement(WINDOW, &PLACE))
		return ;

	VALUES[0] = PLACE.rcNormalPosition.left;
	VALUES[1] = PLACE.rcNormalPosition.top;
	VALUES[2] = PLACE.rcNormalPosition.right;
	VALUES[3] = PLACE.rcNormalPosition.bottom;
	VALUES[4] = (PLACE.showCmd == SW_SHOWMAXIMIZED);

	if (
		(PLACE.showCmd == SW_SHOWMINIMIZED) &&
		(PLACE.flags & WPF_RESTORETOMAXIMIZED)
	)
		VALUES[4] = 1; /* MINIMIZED FROM MAXIMIZED: COMES BACK MAXIMIZED */

	LOCALFUNCTION__SETTINGS_SAVE(L"Window", REG_BINARY, VALUES, sizeof(VALUES));
}

/* WHERE IT WAS LAST TIME (NOT MAXIMIZED), AND IF IT WAS. 0: NOTHING SAVED */
static int
	SETTINGS_WINDOW_LAST(RECT *PLACE, int *MAXIMIZED)
{
	LONG	VALUES[5];
	HKEY	KEY;
	DWORD	TYPE;
	DWORD	SIZE;
	LONG	STATUS;

	if (
		RegOpenKeyExW(
			HKEY_CURRENT_USER, LOCALMACRO__KEY, 0, KEY_READ, &KEY
		) != ERROR_SUCCESS
	)
		return (0);

	SIZE = sizeof(VALUES);
	TYPE = REG_NONE;
	STATUS =
		RegQueryValueExW(KEY, L"Window", NULL, &TYPE, (BYTE *)VALUES, &SIZE);
	RegCloseKey(KEY);

	if (
		(STATUS != ERROR_SUCCESS) ||
		(TYPE != REG_BINARY) ||
		(SIZE != sizeof(VALUES))
	)
		return (0);

	PLACE->left = VALUES[0];
	PLACE->top = VALUES[1];
	PLACE->right = VALUES[2];
	PLACE->bottom = VALUES[3];
	*MAXIMIZED = (VALUES[4] != 0);
	return (1);
}

/*
# PUTS THE WINDOW WHERE IT WAS LAST TIME. NO SAVED PLACE: IT STAYS AS IT IS.
# NEVER SMALLER THAN THE PAGE NEEDS, AND A PLACE ON A SCREEN THAT IS GONE
# (A SECOND MONITOR UNPLUGGED) KEEPS THE SIZE BUT MOVES TO THE MAIN SCREEN.
*/
static void
	SETTINGS_WINDOW_RESTORE(HWND WINDOW, int MIN_WIDTH, int MIN_HEIGHT)
{
	WINDOWPLACEMENT	PLACE;
	MONITORINFO		SCREEN;
	HMONITOR		MONITOR;
	RECT			LAST;
	int				MAXIMIZED;
	LONG			WIDTH;
	LONG			HEIGHT;

	PLACE.length = sizeof(PLACE);

	if (
		!SETTINGS_WINDOW_LAST(&LAST, &MAXIMIZED) ||
		!GetWindowPlacement(WINDOW, &PLACE)
	)
		return ;

	WIDTH = LAST.right - LAST.left;
	HEIGHT = LAST.bottom - LAST.top;

	if (WIDTH < MIN_WIDTH)
		WIDTH = MIN_WIDTH;

	if (HEIGHT < MIN_HEIGHT)
		HEIGHT = MIN_HEIGHT;

	PLACE.rcNormalPosition.left = LAST.left;
	PLACE.rcNormalPosition.top = LAST.top;
	PLACE.rcNormalPosition.right = LAST.left + WIDTH;
	PLACE.rcNormalPosition.bottom = LAST.top + HEIGHT;

	if (MonitorFromRect(&PLACE.rcNormalPosition, MONITOR_DEFAULTTONULL) == NULL)
	{
		MONITOR = MonitorFromWindow(WINDOW, MONITOR_DEFAULTTOPRIMARY);
		SCREEN.cbSize = sizeof(SCREEN);

		if (!GetMonitorInfoW(MONITOR, &SCREEN))
			return ;

		PLACE.rcNormalPosition.left = SCREEN.rcWork.left +
			(SCREEN.rcWork.right - SCREEN.rcWork.left - WIDTH) / 2;
		PLACE.rcNormalPosition.top = SCREEN.rcWork.top +
			(SCREEN.rcWork.bottom - SCREEN.rcWork.top - HEIGHT) / 2;
		PLACE.rcNormalPosition.right = PLACE.rcNormalPosition.left + WIDTH;
		PLACE.rcNormalPosition.bottom = PLACE.rcNormalPosition.top + HEIGHT;
	}

	PLACE.flags = 0;
	PLACE.showCmd = SW_SHOWNORMAL;

	if (MAXIMIZED)
		PLACE.showCmd = SW_SHOWMAXIMIZED;

	SetWindowPlacement(WINDOW, &PLACE);
}
/* *********************** [^] THE WINDOW'S PLACE [^] *********************** */

#endif /* !SETTINGS_H */
