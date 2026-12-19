/******************************************************************************\
# H - OBJFILE                                    #       Maximum Tension       #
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
|*|                              AN OBJECT FILE                              |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| ONE OR MORE OBJECTS (A PC WITH ITS RAM, A PRINTER WITH ITS DRIVER) TO    |*|
|*| CARRY FROM ONE PROJECT TO ANOTHER, OR FROM SCOPE INTO A PROJECT. IT IS A |*|
|*| PNG TOO: ITS PICTURE IS THE OBJECT'S ICON, SO A FOLDER OF THEM LOOKS     |*|
|*| LIKE WHAT IS IN THEM.                                                    |*|
|*|                                                                          |*|
|*| IT IS NEVER ENCRYPTED: IT IS FOR MOVING THINGS, NOT FOR KEEPING THEM.    |*|
|*| QUANTUM PLAN AND SCOPE BOTH USE THIS FILE.                               |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [THE FILE: PNG CHUNKS]                                              : *|
|* : 1|                                                                     : *|
|* : 2| PNG SIGNATURE, THEN THE PICTURE'S OWN CHUNKS (IHDR, IDAT ...)       : *|
|* : 3| "qpOb"  THE OBJECTS, AS JSON (UTF-8):                               : *|
|* : 4|         {format, version, root, objects, files, types}              : *|
|* : 5| "qpOf"  ONE PER FILE: ITS 16 BYTE ID, THEN THE FILE AS IT IS        : *|
|* : 6| "IEND"                                                              : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef OBJFILE_H
#define OBJFILE_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "COMMON.H"
/******* "^^^^^^^^^^"
 * typedef	HANDLE;
 * HANDLE	CreateFileW(LPCWSTR, DWORD, DWORD, void *, DWORD, DWORD, HANDLE);
 * BOOL	ReadFile(HANDLE, void *, DWORD, DWORD *, void *);
 * BOOL	WriteFile(HANDLE, const void *, DWORD, DWORD *, void *);
 * BOOL	CloseHandle(HANDLE);
 * BOOL	DeleteFileW(LPCWSTR);
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] STATE [v] ****************************** */
#define OBJFILE_ID 16
#define OBJFILE_CHUNK 12 /* LENGTH, TYPE, ..., CRC */
#define OBJFILE_MAX_JSON 0X4000000 /* 64 MB OF OBJECTS */
#define OBJFILE_MAX_FILE 0X20000000 /* 512 MB: ONE FILE IN IT */
#define OBJFILE_MAX_PICTURE 0X400000 /* 4 MB: ITS PICTURE */

static const unsigned char	G_OBJFILE_PNG[8] = {
	0X89, 'P', 'N', 'G', 0X0D, 0X0A, 0X1A, 0X0A
};

/* WHAT OBJFILE_READ CALLS FOR EACH FILE IN IT. 0 STOPS THE READING */
typedef int	(*T_OBJFILE_EACH)(
	const unsigned char *, const unsigned char *, unsigned long long, void *
);
/* ***************************** [^] STATE [^] ****************************** */

/* *************************** [v] SMALL HELPERS [v] ************************ */
static DWORD
	LOCALFUNCTION__OBJFILE_CRC(
		DWORD CRC,
		const unsigned char *DATA,
		size_t SIZE
	)
{
	size_t	AT;
	int		BIT;

	for (AT = 0; AT < SIZE; AT++)
	{
		CRC ^= DATA[AT];

		for (BIT = 0; BIT < 8; BIT++)
		{
			if (CRC & 1)
				CRC = (CRC >> 1) ^ 0XEDB88320;
			else
				CRC >>= 1;
		}
	}

	return (CRC);
}

static void
	LOCALFUNCTION__OBJFILE_PUT32(unsigned char *AT, DWORD VALUE)
{
	AT[0] = (unsigned char)((VALUE >> 24) & 0XFF);
	AT[1] = (unsigned char)((VALUE >> 16) & 0XFF);
	AT[2] = (unsigned char)((VALUE >> 8) & 0XFF);
	AT[3] = (unsigned char)(VALUE & 0XFF);
}

static DWORD
	LOCALFUNCTION__OBJFILE_GET32(const unsigned char *AT)
{
	return (
		((DWORD)AT[0] << 24) | ((DWORD)AT[1] << 16) |
		((DWORD)AT[2] << 8) | (DWORD)AT[3]
	);
}

/* WRITES ALL OF SIZE (IN PIECES: WriteFile TAKES A DWORD) */
static int
	LOCALFUNCTION__OBJFILE_WRITE(
		HANDLE FILE,
		const unsigned char *DATA,
		unsigned long long SIZE
	)
{
	DWORD	PIECE;
	DWORD	DONE;

	while (SIZE > 0)
	{
		PIECE = 0X100000;

		if (SIZE < PIECE)
			PIECE = (DWORD)SIZE;

		if (!WriteFile(FILE, DATA, PIECE, &DONE, NULL) || (DONE != PIECE))
			return (0);

		DATA += PIECE;
		SIZE -= PIECE;
	}

	return (1);
}

static int
	LOCALFUNCTION__OBJFILE_READ(
		HANDLE FILE,
		unsigned char *DATA,
		unsigned long long SIZE
	)
{
	DWORD	PIECE;
	DWORD	DONE;

	while (SIZE > 0)
	{
		PIECE = 0X100000;

		if (SIZE < PIECE)
			PIECE = (DWORD)SIZE;

		if (!ReadFile(FILE, DATA, PIECE, &DONE, NULL) || (DONE != PIECE))
			return (0);

		DATA += PIECE;
		SIZE -= PIECE;
	}

	return (1);
}

/* ONE PNG CHUNK: TYPE, A HEAD (MAY BE EMPTY) AND THE DATA AFTER IT */
static int
	LOCALFUNCTION__OBJFILE_CHUNK(
		HANDLE FILE,
		const char *TYPE,
		const unsigned char *HEAD,
		DWORD HEAD_SIZE,
		const unsigned char *DATA,
		unsigned long long SIZE
	)
{
	unsigned char	BYTES[8];
	DWORD			CRC;

	if (HEAD_SIZE + SIZE > 0X7FFFFFFF)
		return (0);

	LOCALFUNCTION__OBJFILE_PUT32(BYTES, (DWORD)(HEAD_SIZE + SIZE));
	memcpy(BYTES + 4, TYPE, 4);
	CRC = LOCALFUNCTION__OBJFILE_CRC(0XFFFFFFFF, BYTES + 4, 4);
	CRC = LOCALFUNCTION__OBJFILE_CRC(CRC, HEAD, HEAD_SIZE);
	CRC = LOCALFUNCTION__OBJFILE_CRC(CRC, DATA, (size_t)SIZE);

	if (
		!LOCALFUNCTION__OBJFILE_WRITE(FILE, BYTES, 8) ||
		!LOCALFUNCTION__OBJFILE_WRITE(FILE, HEAD, HEAD_SIZE) ||
		!LOCALFUNCTION__OBJFILE_WRITE(FILE, DATA, SIZE)
	)
		return (0);

	LOCALFUNCTION__OBJFILE_PUT32(BYTES, CRC ^ 0XFFFFFFFF);
	return (LOCALFUNCTION__OBJFILE_WRITE(FILE, BYTES, 4));
}
/* *************************** [^] SMALL HELPERS [^] ************************ */

/* ***************************** [v] WRITING [v] **************************** */
/* BASE64 TO BYTES: A NEW BUFFER (free() IT) OF *SIZE BYTES, OR NULL */
static unsigned char *
	OBJFILE_BASE64(const char *BASE64, size_t MAX, DWORD *SIZE)
{
	static const char	TABLE[] =
		"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
	unsigned char		*BYTES;
	const char			*FOUND;
	DWORD				BITS;
	int					HAVE;

	*SIZE = 0;

	if ((BASE64 == NULL) || (strlen(BASE64) / 4 * 3 > MAX))
		return (NULL);

	BYTES = (unsigned char *)malloc(strlen(BASE64) / 4 * 3 + 3);
	BITS = 0;
	HAVE = 0;

	for (; (BYTES != NULL) && (*BASE64 != '\0'); BASE64++)
	{
		FOUND = strchr(TABLE, *BASE64);

		if ((FOUND == NULL) || (*BASE64 == '='))
			continue ;

		BITS = (BITS << 6) | (DWORD)(FOUND - TABLE);
		HAVE += 6;

		if (HAVE >= 8)
		{
			HAVE -= 8;
			BYTES[(*SIZE)++] = (unsigned char)((BITS >> HAVE) & 0XFF);
		}
	}

	return (BYTES);
}

/*
 * A PNG FROM THE PAGE (BASE64, ITS PICTURE OF THE ICON) TO BYTES UP TO ITS
 * "IEND": OUR CHUNKS GO THERE. A NEW BUFFER (free() IT), OR NULL WHEN IT IS
 * NOT A PNG.
 */
static unsigned char *
	OBJFILE_PICTURE(const char *BASE64, DWORD *SIZE)
{
	unsigned char	*PICTURE;
	DWORD			AT;
	DWORD			LENGTH;

	PICTURE = OBJFILE_BASE64(BASE64, OBJFILE_MAX_PICTURE, SIZE);

	if (
		(PICTURE == NULL) ||
		(*SIZE < 8 + OBJFILE_CHUNK) ||
		(memcmp(PICTURE, G_OBJFILE_PNG, 8) != 0)
	)
	{
		free(PICTURE);
		*SIZE = 0;
		return (NULL);
	}

	AT = 8;

	while (AT + OBJFILE_CHUNK <= *SIZE)
	{
		LENGTH = LOCALFUNCTION__OBJFILE_GET32(PICTURE + AT);

		if (
			(memcmp(PICTURE + AT + 4, "IEND", 4) == 0) ||
			(AT + OBJFILE_CHUNK + LENGTH > *SIZE)
		)
			break ;

		AT += OBJFILE_CHUNK + LENGTH;
	}

	*SIZE = AT;
	return (PICTURE);
}

/*
 * STARTS AN OBJECT FILE AT PATH: THE PICTURE (WITHOUT ITS "IEND") AND THE
 * JSON. THEN OBJFILE_ADD FOR EACH FILE AND OBJFILE_END. NULL: IT COULD NOT
 * BE WRITTEN (NOTHING IS LEFT BEHIND).
 */
static HANDLE
	OBJFILE_BEGIN(
		const WCHAR *PATH,
		const unsigned char *PICTURE,
		DWORD PICTURE_SIZE,
		const char *JSON
	)
{
	HANDLE	FILE;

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
		return (NULL);

	if (
		!LOCALFUNCTION__OBJFILE_WRITE(FILE, PICTURE, PICTURE_SIZE) ||
		!LOCALFUNCTION__OBJFILE_CHUNK(
			FILE,
			"qpOb",
			NULL,
			0,
			(const unsigned char *)JSON,
			strlen(JSON)
		)
	)
	{
		CloseHandle(FILE);
		DeleteFileW(PATH);
		return (NULL);
	}

	return (FILE);
}

/* ONE FILE INTO IT: ITS ID AND ITS BYTES */
static int
	OBJFILE_ADD(
		HANDLE FILE,
		const unsigned char *ID,
		const unsigned char *DATA,
		unsigned long long SIZE
	)
{
	return (LOCALFUNCTION__OBJFILE_CHUNK(FILE, "qpOf", ID, OBJFILE_ID,
		DATA, SIZE));
}

/* "IEND" AND CLOSES IT. OK 0 (SOMETHING FAILED ON THE WAY): IT IS DELETED */
static int
	OBJFILE_END(HANDLE FILE, const WCHAR *PATH, int OK)
{
	OK = OK &&
		LOCALFUNCTION__OBJFILE_CHUNK(FILE, "IEND", NULL, 0, NULL, 0) &&
		FlushFileBuffers(FILE);
	CloseHandle(FILE);

	if (!OK)
		DeleteFileW(PATH);

	return (OK);
}
/* ***************************** [^] WRITING [^] **************************** */

/* ***************************** [v] READING [v] **************************** */
/*
 * READS AN OBJECT FILE: EACH(ID, BYTES, SIZE, USERDATA) FOR EVERY FILE IN
 * IT, THEN ITS JSON IS GIVEN BACK (A NEW TEXT: free() IT). NULL: NOT AN
 * OBJECT FILE (*IS_OBJECT 0), OR BROKEN, OR EACH SAID STOP (*IS_OBJECT 1).
 */
static char *
	OBJFILE_READ(
		const WCHAR *PATH,
		T_OBJFILE_EACH EACH,
		void *USERDATA,
		int *IS_OBJECT
	)
{
	unsigned char		HEAD[8];
	unsigned char		*DATA;
	char				*JSON;
	HANDLE				FILE;
	LARGE_INTEGER		FILE_SIZE;
	LARGE_INTEGER		NEXT;
	unsigned long long	AT;
	DWORD				LENGTH;
	int					OK;

	*IS_OBJECT = 0;
	JSON = NULL;
	FILE = CreateFileW(
		PATH,
		GENERIC_READ,
		FILE_SHARE_READ,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (FILE == INVALID_HANDLE_VALUE)
		return (NULL);

	OK = GetFileSizeEx(FILE, &FILE_SIZE) &&
		LOCALFUNCTION__OBJFILE_READ(FILE, HEAD, 8) &&
		(memcmp(HEAD, G_OBJFILE_PNG, 8) == 0);
	AT = 8;

	while (OK && (AT + OBJFILE_CHUNK <= (unsigned long long)FILE_SIZE.QuadPart))
	{
		OK = LOCALFUNCTION__OBJFILE_READ(FILE, HEAD, 8);
		LENGTH = LOCALFUNCTION__OBJFILE_GET32(HEAD);

		if (
			!OK ||
			(memcmp(HEAD + 4, "IEND", 4) == 0) ||
			(
				AT + OBJFILE_CHUNK + LENGTH >
				(unsigned long long)FILE_SIZE.QuadPart
			)
		)
			break ;

		DATA = NULL;

		/* ONLY OUR CHUNKS ARE READ; THE PICTURE'S ARE SKIPPED */
		if (
			(
				(memcmp(HEAD + 4, "qpOb", 4) == 0) &&
				(LENGTH <= OBJFILE_MAX_JSON)
			) ||
			(
				(memcmp(HEAD + 4, "qpOf", 4) == 0) &&
				(LENGTH >= OBJFILE_ID) &&
				(LENGTH <= OBJFILE_MAX_FILE + OBJFILE_ID)
			)
		)
		{
			DATA = (unsigned char *)malloc((size_t)LENGTH + 1);
			OK = (DATA != NULL) &&
				LOCALFUNCTION__OBJFILE_READ(FILE, DATA, LENGTH);
		}

		if (OK && (DATA != NULL) && (memcmp(HEAD + 4, "qpOb", 4) == 0))
		{
			DATA[LENGTH] = '\0';
			free(JSON);
			JSON = (char *)DATA;
			DATA = NULL;
			*IS_OBJECT = 1;
		}
		else if (OK && (DATA != NULL))
			OK = EACH(DATA, DATA + OBJFILE_ID, LENGTH - OBJFILE_ID, USERDATA);

		free(DATA);
		AT += OBJFILE_CHUNK + LENGTH;
		NEXT.QuadPart = (LONGLONG)AT;
		OK = OK && SetFilePointerEx(FILE, NEXT, NULL, FILE_BEGIN);
	}

	CloseHandle(FILE);

	if (!OK)
	{
		free(JSON);
		return (NULL);
	}

	return (JSON);
}
/* ***************************** [^] READING [^] **************************** */

#endif /* !OBJFILE_H */
