/******************************************************************************\
# H - SYSTEM                                     #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/31 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/31 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                       WHICH WINDOWS THIS PC HAS                          |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| ONE LINE OF TEXT, THE WAY QUANTUM PLAN TAKES IT APART AGAIN (os_parse IN |*|
|*| ITS core.js):                                                            |*|
|*|                                                                          |*|
|*|     Windows 11 Pro 25H2 64-bit (26200.1234), auto update                 |*|
|*|     Windows 10 Pro 22H2 64-bit (19045.5247)                              |*|
|*|     Windows 7 Professional SP1 64-bit (7601)                             |*|
|*|                                                                          |*|
|*| "auto update": THE NEXT VERSION COMES BY ITSELF, SO THE ONE IN THE TEXT  |*|
|*| IS ONLY THE ONE OF TODAY.                                                |*|
|*|__________________________________________________________________________|*|
\******************************************************************************/

#ifndef SYSTEM_H
#define SYSTEM_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "WMI.H"
/******* "^^^^^^^"
 * static char	*WMI_TEXT(IWbemClassObject *, const WCHAR *);
 */
#include "../../SHARED/COMMON.H"
/******* "^^^^^^^^^^^^^^^^^^^^^"
 * static const char	*TEXT_OR(const char *, const char *);
 * static char			*WIDE_TO_UTF8(const WCHAR *);
 */
#include <windows.h>
/******* "^^^^^^^^^"
 * typedef	HKEY;
 * LONG	RegOpenKeyExW(HKEY, LPCWSTR, DWORD, REGSAM, PHKEY);
 * LONG	RegQueryValueExW(
 * 	HKEY, LPCWSTR, LPDWORD, LPDWORD, LPBYTE, LPDWORD
 * );
 * LONG	RegCloseKey(HKEY);
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] STATE [v] ****************************** */
#define SYSTEM_NOW L"SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion"
#define SYSTEM_RULES L"SOFTWARE\\Policies\\Microsoft\\Windows\\WindowsUpdate"
#define SYSTEM_RULES_AU SYSTEM_RULES L"\\AU"
#define SYSTEM_SERVICE L"SYSTEM\\CurrentControlSet\\Services\\wuauserv"
#define SYSTEM_VALUE_MAX 64
/* ***************************** [^] STATE [^] ****************************** */

/* A VALUE OF HKEY_LOCAL_MACHINE AS TEXT, A NUMBER WRITTEN OUT. "": NONE */
static void
	LOCALFUNCTION__SYSTEM_VALUE(
		const WCHAR *PATH,
		const WCHAR *NAME,
		char INTO[SYSTEM_VALUE_MAX]
	)
{
	union
	{
		WCHAR	TEXT[SYSTEM_VALUE_MAX];
		DWORD	NUMBER;
	}		VALUE;
	HKEY	KEY;
	DWORD	SIZE;
	DWORD	TYPE;
	char	*UTF8;

	INTO[0] = '\0';
	memset(&VALUE, 0, sizeof(VALUE));
	SIZE = sizeof(VALUE) - sizeof(WCHAR);

	/* A 32-BIT SCOPE ON A 64-BIT WINDOWS IS SHOWN ANOTHER PLACE WITHOUT THIS */
	if (
		RegOpenKeyExW(
			HKEY_LOCAL_MACHINE,
			PATH,
			0,
			KEY_QUERY_VALUE | KEY_WOW64_64KEY,
			&KEY
		) != ERROR_SUCCESS
	)
		return ;

	if (
		RegQueryValueExW(KEY, NAME, NULL, &TYPE, (BYTE *)&VALUE, &SIZE) !=
		ERROR_SUCCESS
	)
		TYPE = REG_NONE;

	RegCloseKey(KEY);

	if (TYPE == REG_DWORD)
		snprintf(
			INTO,
			SYSTEM_VALUE_MAX,
			"%lu",
			(unsigned long)VALUE.NUMBER
		);
	else if (TYPE == REG_SZ)
	{
		UTF8 = WIDE_TO_UTF8(VALUE.TEXT);
		snprintf(INTO, SYSTEM_VALUE_MAX, "%s", TEXT_OR(UTF8, ""));
		free(UTF8);
	}
}

static int
	LOCALFUNCTION__SYSTEM_IS(
		const WCHAR *PATH,
		const WCHAR *NAME,
		const char *WANTED
	)
{
	char	VALUE[SYSTEM_VALUE_MAX];

	LOCALFUNCTION__SYSTEM_VALUE(PATH, NAME, VALUE);
	return (strcmp(VALUE, WANTED) == 0);
}

/*
 * DOES THE NEXT VERSION COME BY ITSELF? NOT WHEN AN ADMINISTRATOR:
 * - TURNED IT OFF (NoAutoUpdate), OR MADE IT ASK FIRST (AUOptions 2);
 * - HOLDS THIS PC AT ONE VERSION (TargetReleaseVersion);
 * - SWITCHED THE UPDATE SERVICE OFF (Start 4).
 *
 * UPDATES THAT ARE ONLY PAUSED FOR SOME DAYS COME BY THEMSELVES AGAIN.
 */
static int
	LOCALFUNCTION__SYSTEM_UPDATES(void)
{
	if (LOCALFUNCTION__SYSTEM_IS(SYSTEM_RULES_AU, L"NoAutoUpdate", "1"))
		return (0);

	if (LOCALFUNCTION__SYSTEM_IS(SYSTEM_RULES_AU, L"AUOptions", "2"))
		return (0);

	if (LOCALFUNCTION__SYSTEM_IS(SYSTEM_RULES, L"TargetReleaseVersion", "1"))
		return (0);

	return (!LOCALFUNCTION__SYSTEM_IS(SYSTEM_SERVICE, L"Start", "4"));
}

/* "Microsoft® Windows Vista™ Business": WITHOUT THE MAKER AND ITS SIGNS */
static void
	LOCALFUNCTION__SYSTEM_NAME(const char *FROM, char *INTO, size_t SIZE)
{
	static const char *const	SKIP[] = {
		"Microsoft",
		"\xC2\xAE", /* (R) */
		"\xE2\x84\xA2" /* TM */
	};
	size_t						AT;
	size_t						LENGTH;
	int							INDEX;

	AT = 0;

	while ((*FROM != '\0') && (AT + 1 < SIZE))
	{
		LENGTH = 0;

		for (INDEX = 0; (INDEX < 3) && (LENGTH == 0); INDEX++)
			if (strncmp(FROM, SKIP[INDEX], strlen(SKIP[INDEX])) == 0)
				LENGTH = strlen(SKIP[INDEX]);

		/* NO SPACE AT THE START, AND NEVER TWO */
		if (
			(LENGTH == 0) &&
			((*FROM != ' ') || ((AT > 0) && (INTO[AT - 1] != ' ')))
		)
			INTO[AT++] = *FROM;

		if (LENGTH == 0)
			LENGTH = 1;

		FROM += LENGTH;
	}

	INTO[AT] = '\0';
}

/* THE LINE OF TEXT FROM ITS Win32_OperatingSystem ROW. free() IT */
static char *
	SYSTEM_TEXT(IWbemClassObject *ROW)
{
	char *const	CAPTION = WMI_TEXT(ROW, L"Caption");
	char *const	VERSION = WMI_TEXT(ROW, L"Version");
	char *const	WIDTH = WMI_TEXT(ROW, L"OSArchitecture");
	char *const	SERVICE = WMI_TEXT(ROW, L"ServicePackMajorVersion");
	const char	*BUILD;
	const char	*BITS;
	const char	*UPDATES;
	char		NAME[128];
	char		RELEASE[SYSTEM_VALUE_MAX];
	char		PATCH[SYSTEM_VALUE_MAX];
	char		TEXT[512];
	int			IS_NEW;

	LOCALFUNCTION__SYSTEM_NAME(TEXT_OR(CAPTION, "Windows"), NAME, sizeof(NAME));
	RELEASE[0] = '\0';
	PATCH[0] = '\0';
	BITS = "";
	UPDATES = "";
	BUILD = strrchr(TEXT_OR(VERSION, ""), '.');

	/* A SERVER STAYS THE ONE IT IS, ONLY 10 AND 11 HAVE A NEW ONE EVERY YEAR */
	IS_NEW = (atoi(TEXT_OR(VERSION, "0")) >= 10) && !strstr(NAME, "Server");

	/* "ARM 64-bit Processor", "64-bit", IN SOME LANGUAGES "64 bit" */
	if (strstr(TEXT_OR(WIDTH, ""), "ARM") != NULL)
		BITS = " ARM64";
	else if (strstr(TEXT_OR(WIDTH, ""), "64") != NULL)
		BITS = " 64-bit";
	else if (strstr(TEXT_OR(WIDTH, ""), "32") != NULL)
		BITS = " 32-bit";

	/* "22H2"; BEFORE 20H2 IT WAS ONLY IN ReleaseId ("1909") */
	if (IS_NEW)
		LOCALFUNCTION__SYSTEM_VALUE(SYSTEM_NOW, L"DisplayVersion", RELEASE);

	if (IS_NEW && (RELEASE[0] == '\0'))
		LOCALFUNCTION__SYSTEM_VALUE(SYSTEM_NOW, L"ReleaseId", RELEASE);

	if (!IS_NEW && (atoi(TEXT_OR(SERVICE, "0")) > 0))
		snprintf(RELEASE, sizeof(RELEASE), "SP%d", atoi(SERVICE));

	if (IS_NEW && LOCALFUNCTION__SYSTEM_UPDATES())
		UPDATES = ", auto update";

	/* THE NUMBER AFTER THE BUILD GROWS WITH EVERY MONTH'S UPDATE */
	LOCALFUNCTION__SYSTEM_VALUE(SYSTEM_NOW, L"UBR", PATCH);

	/* THE PARTS THAT ARE NOT THERE LEAVE NOTHING BEHIND */
	snprintf(TEXT, sizeof(TEXT), "%s", NAME);

	if (RELEASE[0] != '\0')
		snprintf(
			TEXT + strlen(TEXT),
			sizeof(TEXT) - strlen(TEXT),
			" %s",
			RELEASE
		);

	strcat(TEXT, BITS);

	if ((BUILD != NULL) && (PATCH[0] != '\0'))
		snprintf(
			TEXT + strlen(TEXT),
			sizeof(TEXT) - strlen(TEXT),
			" (%.16s.%s)",
			BUILD + 1,
			PATCH
		);
	else if (BUILD != NULL)
		snprintf(
			TEXT + strlen(TEXT),
			sizeof(TEXT) - strlen(TEXT),
			" (%.16s)",
			BUILD + 1
		);

	strcat(TEXT, UPDATES);
	free(CAPTION);
	free(VERSION);
	free(WIDTH);
	free(SERVICE);
	return (_strdup(TEXT));
}

#endif /* !SYSTEM_H */
