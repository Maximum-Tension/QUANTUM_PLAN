/******************************************************************************\
# H - EXPORT                                     #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/19 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/19 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                       WRITING THE OBJECT FILES                           |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| scope.export WRITES ONE OBJECT FILE (SHARED\OBJFILE.H), THE SAME KIND    |*|
|*| QUANTUM PLAN'S "EXPORT AS FILE" WRITES: DROPPED ON QUANTUM PLAN, ITS     |*|
|*| OBJECTS COME IN. THE FILES PUT IN IT (A PRINTER'S DRIVER) ARE READ FROM  |*|
|*| WHERE THEY ARE ON THIS PC, ONE AT A TIME.                                |*|
|*|__________________________________________________________________________|*|
\******************************************************************************/

#ifndef EXPORT_H
#define EXPORT_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "../../SHARED/OBJFILE.H"
/******* "^^^^^^^^^^^^^^^^^^^^^^^"
 * #define OBJFILE_ID
 * #define OBJFILE_MAX_FILE
 * static unsigned char	*OBJFILE_PICTURE(const char *, DWORD *);
 * static HANDLE			OBJFILE_BEGIN(
 * 	const WCHAR *, const unsigned char *, DWORD, const char *
 * );
 * static int				OBJFILE_ADD(
 * 	HANDLE, const unsigned char *, const unsigned char *, unsigned long long
 * );
 * static int				OBJFILE_END(HANDLE, const WCHAR *, int);
 */
#include "../../MODULES/ANSWER.H"
/******* "^^^^^^^^^^^^^^^^^^^^^^^"
 * static char	*ANSWER_FAIL(const char *, const char *);
 * static char	*ANSWER_OK_RAW(const char *);
 * static char	*ANSWER_OK_JSON(S_JSON *);
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* 32 HEX CHARACTERS TO 16 BYTES. 1 = IT WAS ONE */
static int
	LOCALFUNCTION__EXPORT_ID(const char *TEXT, unsigned char *ID)
{
	unsigned int	BYTE;
	int				AT;

	if ((TEXT == NULL) || (strlen(TEXT) != OBJFILE_ID * 2))
		return (0);

	for (AT = 0; AT < OBJFILE_ID; AT++)
	{
		if (sscanf(TEXT + AT * 2, "%2x", &BYTE) != 1)
			return (0);

		ID[AT] = (unsigned char)BYTE;
	}

	return (1);
}

/* A WHOLE FILE FROM THIS PC, IN A NEW BUFFER (*SIZE BYTES), OR NULL */
static unsigned char *
	LOCALFUNCTION__EXPORT_READ(const char *PATH, unsigned long long *SIZE)
{
	WCHAR			*WIDE;
	HANDLE			FILE;
	LARGE_INTEGER	LENGTH;
	unsigned char	*DATA;
	DWORD			DONE;
	DWORD			PIECE;
	int				OK;

	*SIZE = 0;
	WIDE = UTF8_TO_WIDE(PATH);

	if (WIDE == NULL)
		return (NULL);

	FILE = CreateFileW(
		WIDE,
		GENERIC_READ,
		FILE_SHARE_READ,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);
	free(WIDE);

	if (FILE == INVALID_HANDLE_VALUE)
		return (NULL);

	DATA = NULL;
	OK = GetFileSizeEx(FILE, &LENGTH) &&
		(LENGTH.QuadPart <= OBJFILE_MAX_FILE);

	if (OK)
		DATA = (unsigned char *)malloc((size_t)LENGTH.QuadPart + 1);

	*SIZE = 0;

	while (
		OK &&
		(DATA != NULL) &&
		(*SIZE < (unsigned long long)LENGTH.QuadPart)
	)
	{
		PIECE = 0X100000;

		if ((unsigned long long)LENGTH.QuadPart - *SIZE < PIECE)
			PIECE = (DWORD)((unsigned long long)LENGTH.QuadPart - *SIZE);

		OK = ReadFile(FILE, DATA + *SIZE, PIECE, &DONE, NULL) &&
			(DONE == PIECE);
		*SIZE += DONE;
	}

	CloseHandle(FILE);

	if (!OK || (DATA == NULL))
	{
		free(DATA);
		*SIZE = 0;
		return (NULL);
	}

	return (DATA);
}

/*
 * scope.export {path, picture, json, files: [{id, path}]}: ONE OBJECT FILE
 * AT PATH. PICTURE IS ITS ICON AS A PNG (BASE64).
 */
static char *
	EXPORT_RUN(wv_value *ARGS)
{
	const char			*JSON_TEXT_OF;
	WCHAR				*PATH;
	wv_value			*FILES;
	wv_value			*ONE;
	unsigned char		*PICTURE;
	unsigned char		*DATA;
	unsigned char		ID[OBJFILE_ID];
	unsigned long long	SIZE;
	DWORD				PICTURE_SIZE;
	HANDLE				FILE;
	int					AT;
	int					OK;

	PATH = ARG_WIDE(ARGS, "path");
	JSON_TEXT_OF = ARG_STRING(ARGS, "json");
	FILES = wv_get(ARGS, "files");
	PICTURE = OBJFILE_PICTURE(ARG_STRING(ARGS, "picture"), &PICTURE_SIZE);

	if ((PATH == NULL) || (JSON_TEXT_OF == NULL) || (PICTURE == NULL))
	{
		free(PATH);
		free(PICTURE);
		return (ANSWER_FAIL("args", "Where, and what?"));
	}

	FILE = OBJFILE_BEGIN(PATH, PICTURE, PICTURE_SIZE, JSON_TEXT_OF);
	free(PICTURE);

	if (FILE == NULL)
	{
		free(PATH);
		return (ANSWER_FAIL("write", "The file could not be made there"));
	}

	OK = 1;

	for (AT = 0; OK && (AT < wv_count(FILES)); AT++)
	{
		ONE = wv_at(FILES, AT);

		if (!LOCALFUNCTION__EXPORT_ID(wv_string(wv_get(ONE, "id")), ID))
			continue ;

		DATA = LOCALFUNCTION__EXPORT_READ(wv_string(wv_get(ONE, "path")),
			&SIZE);

		if (DATA == NULL)
		{
			OK = 0;
			break ;
		}

		OK = OBJFILE_ADD(FILE, ID, DATA, SIZE);
		free(DATA);
	}

	OK = OBJFILE_END(FILE, PATH, OK);
	free(PATH);

	if (!OK)
		return (ANSWER_FAIL("write", "It could not be written (a file to "
			"put in it could not be read?)"));

	return (ANSWER_OK_RAW("true"));
}

/* scope.file {path}: {name, size} OF A FILE TO PUT IN AN OBJECT */
static char *
	EXPORT_FILE_INFO(wv_value *ARGS)
{
	WCHAR						*PATH;
	WIN32_FILE_ATTRIBUTE_DATA	DATA;
	const WCHAR					*NAME;
	S_JSON						JSON;

	PATH = ARG_WIDE(ARGS, "path");

	if (
		(PATH == NULL) ||
		!GetFileAttributesExW(PATH, GetFileExInfoStandard, &DATA) ||
		(DATA.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY)
	)
	{
		free(PATH);
		return (ANSWER_FAIL("read", "That file is not there"));
	}

	NAME = wcsrchr(PATH, L'\\');

	if (NAME == NULL)
		NAME = PATH;
	else
		NAME++;

	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "name");
	JSON_WSTRING(&JSON, NAME);
	JSON_KEY(&JSON, "size");
	JSON_INT(
		&JSON,
		((long long)DATA.nFileSizeHigh << 32) | DATA.nFileSizeLow
	);
	JSON_OBJECT_END(&JSON);
	free(PATH);
	return (ANSWER_OK_JSON(&JSON));
}

#endif /* !EXPORT_H */
