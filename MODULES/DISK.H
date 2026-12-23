/******************************************************************************\
# H - DISK                                       #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/19 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/23 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                                   DISK                                   |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| WHAT THE PAGE SAVES OUT OR READS IN, OUTSIDE THE PROJECT: A LIST AS A    |*|
|*| CSV FOR EXCEL, A TYPE AS ITS .svg, A MAP AS A PICTURE. ONLY THESE KINDS  |*|
|*| OF FILE, BY THEIR ENDINGS: THE PAGE CAN NOT WRITE AN .exe OR A .bat, OR  |*|
|*| READ ANYTHING BUT A TYPE FILE.                                           |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [PAGE (JAVASCRIPT)]                                                 : *|
|* : 1|                                                                     : *|
|* : 2| await qp.call("disk.write_text", {path, text});   .csv .svg .txt    : *|
|* : 3| await qp.call("disk.write_base64", {path, data});  .png .svg .pdf   : *|
|* : 4| await qp.call("disk.read_text", {path});           .svg            : *|
|* : 5|                                                                     : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef DISK_H
#define DISK_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "ANSWER.H"
/******* "^^^^^^^^"
 * static char	*ANSWER_FAIL(const char *, const char *);
 * static char	*ANSWER_FAIL_WINDOWS(const char *, const char *, DWORD);
 * static char	*ANSWER_OK_RAW(const char *);
 * static char	*ANSWER_OK_JSON(S_JSON *);
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ****************************** [v] DISK [v] ****************************** */
#define DISK_MAX_TEXT 0X1000000 /* 16 MB: A CSV OF EVERY OBJECT FITS */
#define DISK_MAX_READ 0X200000 /* 2 MB: A TYPE FILE */

/* 1 = THE PATH ENDS WITH ONE OF THE ENDINGS (".csv;.svg", ANY CASE) */
static int
	LOCALFUNCTION__ENDS_WITH(const WCHAR *PATH, const WCHAR *ENDINGS)
{
	const WCHAR	*DOT;
	const WCHAR	*AT;
	size_t		LENGTH;

	DOT = wcsrchr(PATH, L'.');

	if ((DOT == NULL) || (wcschr(DOT, L'\\') != NULL))
		return (0);

	LENGTH = wcslen(DOT);

	for (AT = ENDINGS; *AT != L'\0'; AT += wcscspn(AT, L";") + 1)
	{
		if (
			(wcscspn(AT, L";") == LENGTH) &&
			(_wcsnicmp(AT, DOT, LENGTH) == 0)
		)
			return (1);

		if (AT[wcscspn(AT, L";")] == L'\0')
			break ;
	}

	return (0);
}

/* WRITES SIZE BYTES TO A NEW FILE AT PATH. NULL = DONE, ELSE THE ANSWER */
static char *
	LOCALFUNCTION__WRITE_BYTES(
		const WCHAR *PATH,
		const void *DATA,
		DWORD SIZE
	)
{
	HANDLE	FILE;
	DWORD	DONE;
	BOOL	OK;

	FILE = CreateFileW(
		PATH,
		GENERIC_WRITE,
		0,
		NULL,
		CREATE_ALWAYS,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (FILE == INVALID_HANDLE_VALUE)
		return (ANSWER_FAIL_WINDOWS("write", "Save", GetLastError()));

	OK = WriteFile(FILE, DATA, SIZE, &DONE, NULL) && (DONE == SIZE);
	CloseHandle(FILE);

	if (!OK)
		return (ANSWER_FAIL_WINDOWS("write", "Save", GetLastError()));

	return (NULL);
}

/* disk.write_text {path, text}: UTF-8, AS THE PAGE GIVES IT */
static char *
	DISK_WRITE_TEXT(wv_value *ARGS)
{
	WCHAR		*PATH;
	const char	*TEXT;
	char		*ANSWER;

	PATH = ARG_WIDE(ARGS, "path");
	TEXT = ARG_STRING(ARGS, "text");

	if (
		(PATH == NULL) ||
		(TEXT == NULL) ||
		(strlen(TEXT) > DISK_MAX_TEXT) ||
		!LOCALFUNCTION__ENDS_WITH(PATH, L".csv;.svg;.txt;.json")
	)
	{
		free(PATH);
		return (ANSWER_FAIL("args", "Only .csv, .svg, .txt and .json"));
	}

	ANSWER = LOCALFUNCTION__WRITE_BYTES(PATH, TEXT, (DWORD)strlen(TEXT));
	free(PATH);

	if (ANSWER != NULL)
		return (ANSWER);

	return (ANSWER_OK_RAW("true"));
}

/* disk.write_base64 {path, data}: A PICTURE OR AN OFFICE FILE THE PAGE MADE */
static char *
	DISK_WRITE_BASE64(wv_value *ARGS)
{
	static const char	TABLE[] =
		"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
	WCHAR				*PATH;
	const char			*TEXT;
	const char			*FOUND;
	unsigned char		*BYTES;
	char				*ANSWER;
	DWORD				SIZE;
	DWORD				BITS;
	int					HAVE;

	PATH = ARG_WIDE(ARGS, "path");
	TEXT = ARG_STRING(ARGS, "data");

	if (
		(PATH == NULL) ||
		(TEXT == NULL) ||
		(strlen(TEXT) > DISK_MAX_TEXT * 8) ||
		!LOCALFUNCTION__ENDS_WITH(PATH, L".png;.svg;.xlsx;.docx")
	)
	{
		free(PATH);
		return (ANSWER_FAIL("args", "Only .png, .svg, .xlsx and .docx"));
	}

	BYTES = (unsigned char *)malloc(strlen(TEXT) / 4 * 3 + 3);
	SIZE = 0;
	BITS = 0;
	HAVE = 0;

	for (; (BYTES != NULL) && (*TEXT != '\0'); TEXT++)
	{
		FOUND = strchr(TABLE, *TEXT);

		if ((FOUND == NULL) || (*TEXT == '='))
			continue ;

		BITS = (BITS << 6) | (DWORD)(FOUND - TABLE);
		HAVE += 6;

		if (HAVE >= 8)
		{
			HAVE -= 8;
			BYTES[SIZE++] = (unsigned char)((BITS >> HAVE) & 0XFF);
		}
	}

	if (BYTES == NULL)
	{
		free(PATH);
		return (ANSWER_FAIL("memory", "Out of memory"));
	}

	ANSWER = LOCALFUNCTION__WRITE_BYTES(PATH, BYTES, SIZE);
	free(BYTES);
	free(PATH);

	if (ANSWER != NULL)
		return (ANSWER);

	return (ANSWER_OK_RAW("true"));
}

/* disk.read_text {path}: A TYPE FILE (.svg), AS TEXT */
static char *
	DISK_READ_TEXT(wv_value *ARGS)
{
	WCHAR	*PATH;
	HANDLE	FILE;
	DWORD	SIZE;
	DWORD	DONE;
	char	*TEXT;
	S_JSON	JSON;

	PATH = ARG_WIDE(ARGS, "path");

	if ((PATH == NULL) || !LOCALFUNCTION__ENDS_WITH(PATH, L".svg"))
	{
		free(PATH);
		return (ANSWER_FAIL("args", "Only .svg type files"));
	}

	FILE = CreateFileW(
		PATH,
		GENERIC_READ,
		FILE_SHARE_READ,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);
	free(PATH);

	if (FILE == INVALID_HANDLE_VALUE)
		return (ANSWER_FAIL_WINDOWS("read", "Open", GetLastError()));

	SIZE = GetFileSize(FILE, NULL);

	if ((SIZE == INVALID_FILE_SIZE) || (SIZE > DISK_MAX_READ))
	{
		CloseHandle(FILE);
		return (ANSWER_FAIL("size", "A type file is 2 MB at most"));
	}

	TEXT = (char *)malloc(SIZE + 1);

	if ((TEXT == NULL) || !ReadFile(FILE, TEXT, SIZE, &DONE, NULL))
	{
		CloseHandle(FILE);
		free(TEXT);
		return (ANSWER_FAIL("read", "The file could not be read"));
	}

	CloseHandle(FILE);
	TEXT[DONE] = '\0';
	JSON_INIT(&JSON);
	JSON_STRING(&JSON, TEXT);
	free(TEXT);
	return (ANSWER_OK_JSON(&JSON));
}
/* ****************************** [^] DISK [^] ****************************** */

#endif /* !DISK_H */
