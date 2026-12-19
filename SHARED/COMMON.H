/******************************************************************************\
# H - COMMON                                     #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/11/27 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/19 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                                  COMMON                                  |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| HELPERS SHARED BY QUANTUM PLAN AND ITS SCOPE (FROM USRMNGR): A GROWING   |*|
|*| JSON TEXT BUFFER, UTF-8 <-> UTF-16 CONVERSION, WINDOWS ERROR CODES AS    |*|
|*| TEXT AND READERS FOR THE ARGUMENTS THE PAGE SENDS. EVERY COMMAND WRITES  |*|
|*| ITS ANSWER WITH THESE.                                                   |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [C LANGUAGE]                                                        : *|
|* : 1|                                                                     : *|
|* : 2| S_JSON    JSON;                                                     : *|
|* : 3|                                                                     : *|
|* : 4| JSON_INIT(&JSON);                                                   : *|
|* : 5| JSON_OBJECT_BEGIN(&JSON);                                           : *|
|* : 6| JSON_KEY(&JSON, "name");                                            : *|
|* : 7| JSON_WSTRING(&JSON, L"Teoman");                                     : *|
|* : 8| JSON_OBJECT_END(&JSON);                                             : *|
|* : 9| puts(JSON_TEXT(&JSON));                                             : *|
|* :10| JSON_FREE(&JSON);                                                   : *|
|* :11|                                                                     : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef COMMON_H
#define COMMON_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include <windows.h>
/******* """""""""""
 * int		MultiByteToWideChar(UINT, DWORD, LPCCH, int, LPWSTR, int);
 * int		WideCharToMultiByte(
 * 	UINT, DWORD, LPCWCH, int, LPSTR, int, LPCCH, LPBOOL
 * );
 * DWORD	FormatMessageW(
 * 	DWORD, LPCVOID, DWORD, DWORD, LPWSTR, DWORD, va_list *
 * );
 * HMODULE	LoadLibraryExW(LPCWSTR, HANDLE, DWORD);
 * BOOL		FreeLibrary(HMODULE);
 * HLOCAL	LocalFree(HLOCAL);
 */
#include <stdio.h>
/******* """""""""
 * int	snprintf(char *, size_t, const char *, ...);
 */
#include <stdlib.h>
/******* """"""""""
 * void	*malloc(size_t);
 * void	*realloc(void *, size_t);
 * void	free(void *);
 */
#include <string.h>
/******* """"""""""
 * void		*memcpy(void *, const void *, size_t);
 * size_t	strlen(const char *);
 * int		strcmp(const char *, const char *);
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* *************************** [v] FALLBACKS [v] **************************** */
/* TEXT, OR FALLBACK WHEN TEXT IS NULL */
static const char *
	TEXT_OR(const char *TEXT, const char *FALLBACK)
{
	if (TEXT == NULL)
		return (FALLBACK);

	return (TEXT);
}

static const WCHAR *
	WTEXT_OR(const WCHAR *TEXT, const WCHAR *FALLBACK)
{
	if (TEXT == NULL)
		return (FALLBACK);

	return (TEXT);
}
/* *************************** [^] FALLBACKS [^] **************************** */

/* ************************** [v] JSON BUFFER [v] *************************** */
typedef struct S_JSON
{
	char	*DATA;
	size_t	LENGTH;
	size_t	CAPACITY;
	int		FAILED;
}	S_JSON;

static void
	JSON_INIT(S_JSON *JSON)
{
	JSON->DATA = NULL;
	JSON->LENGTH = 0;
	JSON->CAPACITY = 0;
	JSON->FAILED = 0;
}

static void
	JSON_FREE(S_JSON *JSON)
{
	free(JSON->DATA);
	JSON_INIT(JSON);
}

/* APPENDS RAW BYTES. A FAILED GROW IS REMEMBERED AND ENDS ALL WRITING */
static void
	JSON_APPEND(S_JSON *JSON, const char *TEXT, size_t LENGTH)
{
	size_t	NEW_CAPACITY;
	char	*NEW_DATA;

	if (JSON->FAILED)
		return ;

	if (JSON->LENGTH + LENGTH + 1 > JSON->CAPACITY)
	{
		if (JSON->CAPACITY == 0)
			NEW_CAPACITY = 1024;
		else
			NEW_CAPACITY = JSON->CAPACITY;

		while (JSON->LENGTH + LENGTH + 1 > NEW_CAPACITY)
			NEW_CAPACITY *= 2;

		NEW_DATA = (char *)realloc(JSON->DATA, NEW_CAPACITY);

		if (NEW_DATA == NULL)
		{
			JSON->FAILED = 1;
			return ;
		}

		JSON->DATA = NEW_DATA;
		JSON->CAPACITY = NEW_CAPACITY;
	}

	memcpy(JSON->DATA + JSON->LENGTH, TEXT, LENGTH);
	JSON->LENGTH += LENGTH;
	JSON->DATA[JSON->LENGTH] = '\0';
}

/* A COMMA BEFORE A VALUE OR KEY, UNLESS IT OPENS A CONTAINER OR FOLLOWS ':' */
static void
	LOCALFUNCTION__JSON_SEPARATE(S_JSON *JSON)
{
	char	LAST;

	if ((JSON->LENGTH == 0) || JSON->FAILED)
		return ;

	LAST = JSON->DATA[JSON->LENGTH - 1];

	if ((LAST != '{') && (LAST != '[') && (LAST != ':'))
		JSON_APPEND(JSON, ",", 1);
}

/* A FINISHED VALUE, ALREADY VALID JSON */
static void
	JSON_RAW(S_JSON *JSON, const char *TEXT)
{
	LOCALFUNCTION__JSON_SEPARATE(JSON);
	JSON_APPEND(JSON, TEXT, strlen(TEXT));
}

static void
	JSON_OBJECT_BEGIN(S_JSON *JSON)
{
	JSON_RAW(JSON, "{");
}

static void
	JSON_OBJECT_END(S_JSON *JSON)
{
	JSON_APPEND(JSON, "}", 1);
}

static void
	JSON_ARRAY_BEGIN(S_JSON *JSON)
{
	JSON_RAW(JSON, "[");
}

static void
	JSON_ARRAY_END(S_JSON *JSON)
{
	JSON_APPEND(JSON, "]", 1);
}

/* A QUOTED, ESCAPED UTF-8 STRING. NULL BECOMES null */
static void
	JSON_STRING(S_JSON *JSON, const char *TEXT)
{
	const unsigned char	*AT;
	char				ESCAPE[8];

	LOCALFUNCTION__JSON_SEPARATE(JSON);

	if (TEXT == NULL)
	{
		JSON_APPEND(JSON, "null", 4);
		return ;
	}

	JSON_APPEND(JSON, "\"", 1);

	for (AT = (const unsigned char *)TEXT; *AT != '\0'; AT++)
	{
		if (*AT == '"')
			JSON_APPEND(JSON, "\\\"", 2);
		else if (*AT == '\\')
			JSON_APPEND(JSON, "\\\\", 2);
		else if (*AT == '\n')
			JSON_APPEND(JSON, "\\n", 2);
		else if (*AT == '\r')
			JSON_APPEND(JSON, "\\r", 2);
		else if (*AT == '\t')
			JSON_APPEND(JSON, "\\t", 2);
		else if (*AT < 0X20)
		{
			snprintf(ESCAPE, sizeof(ESCAPE), "\\u%04X", *AT);
			JSON_APPEND(JSON, ESCAPE, 6);
		}
		else
			JSON_APPEND(JSON, (const char *)AT, 1);
	}

	JSON_APPEND(JSON, "\"", 1);
}

static void
	JSON_KEY(S_JSON *JSON, const char *KEY)
{
	JSON_STRING(JSON, KEY);
	JSON_APPEND(JSON, ":", 1);
}

static void
	JSON_INT(S_JSON *JSON, long long VALUE)
{
	char	NUMBER[32];

	snprintf(NUMBER, sizeof(NUMBER), "%lld", VALUE);
	JSON_RAW(JSON, NUMBER);
}

static void
	JSON_BOOL(S_JSON *JSON, int VALUE)
{
	if (VALUE)
		JSON_RAW(JSON, "true");
	else
		JSON_RAW(JSON, "false");
}

static void
	JSON_NULL(S_JSON *JSON)
{
	JSON_RAW(JSON, "null");
}

/* THE TEXT SO FAR; "null" WHEN NOTHING WAS WRITTEN OR MEMORY RAN OUT */
static const char *
	JSON_TEXT(S_JSON *JSON)
{
	if ((JSON->DATA == NULL) || JSON->FAILED)
		return ("null");

	return (JSON->DATA);
}
/* ************************** [^] JSON BUFFER [^] *************************** */

/* ************************ [v] UTF-8 AND UTF-16 [v] ************************ */
/* NEW UTF-16 COPY OF A UTF-8 STRING, FREE IT WITH free(). NULL STAYS NULL */
static WCHAR *
	UTF8_TO_WIDE(const char *TEXT)
{
	WCHAR	*WIDE;
	int		LENGTH;

	if (TEXT == NULL)
		return (NULL);

	LENGTH = MultiByteToWideChar(CP_UTF8, 0, TEXT, -1, NULL, 0);

	if (LENGTH <= 0)
		return (NULL);

	WIDE = (WCHAR *)malloc((size_t)LENGTH * sizeof(WCHAR));

	if (WIDE == NULL)
		return (NULL);

	MultiByteToWideChar(CP_UTF8, 0, TEXT, -1, WIDE, LENGTH);
	return (WIDE);
}

/* NEW UTF-8 COPY OF A UTF-16 STRING, FREE IT WITH free(). NULL STAYS NULL */
static char *
	WIDE_TO_UTF8(const WCHAR *TEXT)
{
	char	*UTF8;
	int		LENGTH;

	if (TEXT == NULL)
		return (NULL);

	LENGTH = WideCharToMultiByte(CP_UTF8, 0, TEXT, -1, NULL, 0, NULL, NULL);

	if (LENGTH <= 0)
		return (NULL);

	UTF8 = (char *)malloc((size_t)LENGTH);

	if (UTF8 == NULL)
		return (NULL);

	WideCharToMultiByte(CP_UTF8, 0, TEXT, -1, UTF8, LENGTH, NULL, NULL);
	return (UTF8);
}

static void
	JSON_WSTRING(S_JSON *JSON, const WCHAR *TEXT)
{
	char	*UTF8;

	if (TEXT == NULL)
	{
		JSON_NULL(JSON);
		return ;
	}

	UTF8 = WIDE_TO_UTF8(TEXT);
	JSON_STRING(JSON, TEXT_OR(UTF8, ""));
	free(UTF8);
}
/* ************************ [^] UTF-8 AND UTF-16 [^] ************************ */

/* ***************************** [v] ERRORS [v] ***************************** */
/*
# WINDOWS' OWN WORDS FOR AN ERROR CODE, IN THE USER'S LANGUAGE.
# - 2100 TO 2999 ARE NETAPI CODES (NERR_*): THEIR TEXT LIVES IN netmsg.dll.
*/
static void
	ERROR_TEXT(DWORD CODE, char *BUFFER, size_t SIZE)
{
	WCHAR	*MESSAGE;
	HMODULE	NETMSG;
	DWORD	FLAGS;
	DWORD	LENGTH;
	char	*UTF8;

	MESSAGE = NULL;
	NETMSG = NULL;
	FLAGS = FORMAT_MESSAGE_ALLOCATE_BUFFER | FORMAT_MESSAGE_FROM_SYSTEM |
		FORMAT_MESSAGE_IGNORE_INSERTS;

	if ((CODE >= 2100) && (CODE <= 2999))
	{
		NETMSG = LoadLibraryExW(L"netmsg.dll", NULL, LOAD_LIBRARY_AS_DATAFILE);

		if (NETMSG != NULL)
			FLAGS |= FORMAT_MESSAGE_FROM_HMODULE;
	}

	LENGTH = FormatMessageW(FLAGS, NETMSG, CODE, 0, (LPWSTR)&MESSAGE, 0, NULL);

	while (
		(LENGTH > 0) &&
		(
			(MESSAGE[LENGTH - 1] == L'\r') ||
			(MESSAGE[LENGTH - 1] == L'\n') ||
			(MESSAGE[LENGTH - 1] == L' ') ||
			(MESSAGE[LENGTH - 1] == L'.')
		)
	)
		MESSAGE[--LENGTH] = L'\0';

	UTF8 = NULL;

	if (LENGTH > 0)
		UTF8 = WIDE_TO_UTF8(MESSAGE);

	if (UTF8 != NULL)
		snprintf(BUFFER, SIZE, "%s (%lu)", UTF8, (unsigned long)CODE);
	else
		snprintf(BUFFER, SIZE, "Windows error %lu", (unsigned long)CODE);

	free(UTF8);

	if (MESSAGE != NULL)
		LocalFree(MESSAGE);

	if (NETMSG != NULL)
		FreeLibrary(NETMSG);
}

/* "WHAT: WINDOWS' MESSAGE" INTO ERROR, AND -1 TO RETURN FROM A COMMAND */
static int
	FAIL(char *ERR, size_t ERR_SIZE, const char *WHAT, DWORD CODE)
{
	char	MESSAGE[512];

	ERROR_TEXT(CODE, MESSAGE, sizeof(MESSAGE));
	snprintf(ERR, ERR_SIZE, "%s: %s", WHAT, MESSAGE);
	return (-1);
}

static int
	FAIL_TEXT(char *ERR, size_t ERR_SIZE, const char *TEXT)
{
	snprintf(ERR, ERR_SIZE, "%s", TEXT);
	return (-1);
}
/* ***************************** [^] ERRORS [^] ***************************** */

/* *************************** [v] ARGUMENTS [v] **************************** */
/*
# THE PAGE CALLS usrmngr.call("users.update", { name: "x", ... }). THE
# OBJECT ARRIVES AS A wv_value; THESE READ ONE FIELD WITH A DEFAULT.
*/
static const char *
	ARG_STRING(wv_value *ARGS, const char *KEY)
{
	return (wv_string(wv_get(ARGS, KEY)));
}

/* NEW UTF-16 COPY OF A STRING FIELD (free() IT), NULL WHEN MISSING */
static WCHAR *
	ARG_WIDE(wv_value *ARGS, const char *KEY)
{
	return (UTF8_TO_WIDE(ARG_STRING(ARGS, KEY)));
}

static int
	ARG_HAS(wv_value *ARGS, const char *KEY)
{
	wv_value	*VALUE;

	VALUE = wv_get(ARGS, KEY);
	return ((VALUE != NULL) && !wv_is_null(VALUE));
}

static int
	ARG_BOOL(wv_value *ARGS, const char *KEY, int FALLBACK)
{
	wv_value	*VALUE;

	VALUE = wv_get(ARGS, KEY);

	if ((VALUE == NULL) || (wv_type_of(VALUE) != WV_BOOL))
		return (FALLBACK);

	return (wv_bool(VALUE));
}

static long
	ARG_INT(wv_value *ARGS, const char *KEY, long FALLBACK)
{
	wv_value	*VALUE;

	VALUE = wv_get(ARGS, KEY);

	if ((VALUE == NULL) || (wv_type_of(VALUE) != WV_NUMBER))
		return (FALLBACK);

	return ((long)wv_number(VALUE));
}
/* *************************** [^] ARGUMENTS [^] **************************** */

#endif /* COMMON_H */
