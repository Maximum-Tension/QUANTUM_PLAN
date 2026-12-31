/******************************************************************************\
# H - PROJECT                                    #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/19 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/31 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                             THE PROJECT FILE                             |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| ONE FILE HOLDS A WHOLE PROJECT: THE MAP AND EVERY OBJECT (THE PAGE'S     |*|
|*| JSON, "DATA") AND EVERY FILE PUT IN IT (DRIVERS, PICTURES, REPORTS:      |*|
|*| "FILES"). SAVING WRITES THE DATA AGAIN AND ONLY COPIES THE FILES.        |*|
|*|                                                                          |*|
|*| ON A SHARE, OPENING READS ONLY THE DATA; A FILE IS READ WHEN IT IS       |*|
|*| WANTED. WITH MORE THAN 16 MB OF FILES IN IT, A SAVE WRITES ONLY THE NEW  |*|
|*| DATA AT THE END AND CROSSES THE OLD OUT ("qpNo"): THE FILES STAY WHERE   |*|
|*| THEY ARE. ONCE 64 MB OF OLD PARTS ARE IN IT, IT IS WRITTEN AS A WHOLE.   |*|
|*|                                                                          |*|
|*| THE FILE IS A REAL PNG PICTURE (NAME.qplan.png): EXPLORER SHOWS ITS      |*|
|*| PICTURE AS THE FILE'S ICON, AND THE PROJECT IS IN PNG CHUNKS OF ITS OWN  |*|
|*| THAT EVERY PICTURE VIEWER SKIPS ("qpHd", "qpKy", "qpSc").                |*|
|*|                                                                          |*|
|*| A NEW PROJECT IS NOT PROTECTED: ITS PARTS ARE KEPT AS THEY ARE. ONCE IT  |*|
|*| IS PROTECTED (THE PROJECT'S SETTINGS), EVERY PART IS ENCRYPTED WITH ONE  |*|
|*| RANDOM PROJECT KEY, AND "qpKy" HOLDS THAT KEY LOCKED ONCE FOR EACH WAY   |*|
|*| IN: THE PASSWORD, EVERY USB KEY, THE RECOVERY CODE. ANY ONE OF THEM      |*|
|*| OPENS IT, AND CHANGING ONE ONLY WRITES "qpKy" AGAIN.                     |*|
|*|                                                                          |*|
|*| A HIDDEN FILE NEXT TO IT, .lock, SAYS WHO HAS IT OPEN, SO A SECOND       |*|
|*| PERSON WORKS ON IT AS A GUEST (SESSION.H): THE ONE WITH THE LOCK SAVES   |*|
|*| FOR EVERYONE. (IT IS NOT IN %TEMP%: THE OTHER PCS MUST SEE IT.) EVERY    |*|
|*| SAVE KEEPS THE DATA OF THE ONE BEFORE IN .bak1 (UP TO .bak10)            |*|
|*| IN %TEMP%\QUANTUM_PLAN\: THE MAP'S LAST TEN STATES, ON THIS PC.          |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [THE FILE: PNG CHUNKS, BIG ENDIAN LENGTHS, AS PNG WANTS]            : *|
|* : 1|                                                                     : *|
|* : 2| PNG SIGNATURE, THEN THE PICTURE'S OWN CHUNKS (IHDR, IDAT ...)       : *|
|* : 3| "qpHd"  32 BYTES: THE HEAD                                          : *|
|* : 4|         0  8  "QPLAN" 0 0 2   THE MAGIC                             : *|
|* : 5|         8  4  VERSION         2 (LITTLE ENDIAN, AS THE REST)        : *|
|* : 6|         12 4  FLAGS           1 = PROTECTED                         : *|
|* : 7|         16 16 PROJECT ID      RANDOM, MADE ONCE                     : *|
|* : 8| "qpKy"  ONLY WHEN PROTECTED: 128 BYTES FOR EACH WAY IN              : *|
|* : 9|         0  4  KIND            1 PASSWORD, 2 USB KEY, 3 RECOVERY     : *|
|* :10|         4  4  ITERATIONS      PBKDF2 ROUNDS                         : *|
|* :11|         8  16 ID              A USB KEY'S OWN ID (OR RANDOM)        : *|
|* :12|         24 16 SALT                                                  : *|
|* :13|         40 12 NONCE                                                 : *|
|* :14|         52 16 TAG             AES-GCM                               : *|
|* :15|         68 32 PROJECT KEY     ENCRYPTED                             : *|
|* :16|         100 28 LABEL          A USB KEY'S OWNER, UTF-8              : *|
|* :17| "qpSc"  ONE PER SECTION:                                            : *|
|* :18|         0  4  KIND            1 = DATA, 2 = FILE                    : *|
|* :19|         4  16 ID              A FILE'S ID (ZERO FOR DATA)           : *|
|* :20|         20 12 NONCE           ZERO WHEN NOT PROTECTED               : *|
|* :21|         32 16 TAG             ZERO WHEN NOT PROTECTED               : *|
|* :22|         48 .. THE PART        ENCRYPTED WHEN PROTECTED              : *|
|* :23| "qpNo"  A SECTION CROSSED OUT: NOTHING READS IT                     : *|
|* :24| "IEND"                                                              : *|
|* :25|                                                                     : *|
|* : THE HEAD, THE KIND AND THE ID ARE CHECKED WITH EACH PART (GCM'S EXTRA  : *|
|* : DATA): A PART MOVED TO ANOTHER PROJECT OR ID DOES NOT OPEN. A SLOT IS  : *|
|* : CHECKED WITH THE HEAD AND ITS FIRST 24 BYTES.                          : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef PROJECT_H
#define PROJECT_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "ANSWER.H"
/******* "^^^^^^^^"
 * static char	*ANSWER_FAIL(const char *, const char *);
 * static char	*ANSWER_FAIL_WINDOWS(const char *, const char *, DWORD);
 * static char	*ANSWER_OK_RAW(const char *);
 * static char	*ANSWER_OK_JSON(S_JSON *);
 */
#include "CRYPTO.H"
/******* "^^^^^^^^^"
 * #define CRYPTO_KEY
 * #define CRYPTO_SALT
 * #define CRYPTO_NONCE
 * #define CRYPTO_TAG
 * #define CRYPTO_ITERATIONS
 * static void	CRYPTO_WIPE(void *, size_t);
 * static int	CRYPTO_RANDOM(unsigned char *, ULONG);
 * static int	CRYPTO_DERIVE(
 * 	const char *, const unsigned char *, ULONG, unsigned char *
 * );
 * static int	CRYPTO_SEAL(
 * 	const unsigned char *, const unsigned char *, const unsigned char *,
 * 	ULONG, const unsigned char *, ULONG, unsigned char *, unsigned char *
 * );
 * static int	CRYPTO_OPEN(
 * 	const unsigned char *, const unsigned char *, const unsigned char *,
 * 	ULONG, const unsigned char *, ULONG, unsigned char *,
 * 	const unsigned char *
 * );
 */
#include "../SHARED/OBJFILE.H"
/******* "^^^^^^^^^^^^^^^^^^^^"
 * #define OBJFILE_ID
 * typedef	T_OBJFILE_EACH;
 * static unsigned char	*OBJFILE_BASE64(const char *, size_t, DWORD *);
 * static unsigned char	*OBJFILE_PICTURE(const char *, DWORD *);
 * static HANDLE			OBJFILE_BEGIN(
 * 	const WCHAR *, const unsigned char *, DWORD, const char *
 * );
 * static int				OBJFILE_ADD(
 * 	HANDLE, const unsigned char *, const unsigned char *, unsigned long long
 * );
 * static int				OBJFILE_END(HANDLE, const WCHAR *, int);
 * static char			*OBJFILE_READ(
 * 	const WCHAR *, T_OBJFILE_EACH, void *, int *
 * );
 */
#include <ctype.h>
/******* "^^^^^^^^^"
 * int	toupper(int);
 */
#include <wctype.h>
/******* "^^^^^^^^^^"
 * wint_t	towlower(wint_t);
 */
#include <windows.h>
/******* "^^^^^^^^^^^"
 * DWORD	GetTempPathW(DWORD, LPWSTR);
 * BOOL	CreateDirectoryW(LPCWSTR, LPSECURITY_ATTRIBUTES);
 */
#include "USBKEY.H"
/******* "^^^^^^^^^"
 * #define USBKEY_ID
 * #define USBKEY_SECRET
 * #define USBKEY_LABEL
 * #define USBKEY_MAX
 * struct S_USBKEY;
 * static int	USBKEY_PLUGGED(S_USBKEY *, int);
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] STATE [v] ****************************** */
#define PROJECT_VERSION 2
#define PROJECT_HEAD 32 /* THE "qpHd" CHUNK: EVERY SECTION IS CHECKED WITH IT */
#define PROJECT_SECTION 48 /* A "qpSc" CHUNK'S OWN HEADER */
#define PROJECT_CHUNK 12 /* LENGTH, TYPE, ..., CRC: WHAT PNG ADDS TO A CHUNK */
#define PROJECT_ID 16
#define PROJECT_KIND_DATA 1
#define PROJECT_KIND_FILE 2
#define PROJECT_PROTECTED 1 /* THE HEAD'S FLAG */
#define PROJECT_SLOT 128 /* ONE WAY IN, IN "qpKy" */
#define PROJECT_SLOT_AAD 24 /* KIND, ITERATIONS, ID: CHECKED WITH THE KEY */
#define PROJECT_SLOT_LABEL 28
#define PROJECT_MAX_SLOTS 32
#define PROJECT_SLOT_PASSWORD 1
#define PROJECT_SLOT_USB 2
#define PROJECT_SLOT_RECOVERY 3
#define PROJECT_SLOT_BOTH 4 /* USB KEY AND PASSWORD TOGETHER (VAULT.H) */
#define PROJECT_SLOT_OPEN 5 /* NOTHING IS NEEDED (VAULT.H) */
#define PROJECT_USB_ROUNDS 1000 /* A USB KEY'S SECRET IS ALREADY RANDOM */
#define PROJECT_RECOVERY 25 /* SYMBOLS IN A RECOVERY CODE: 125 BITS */
#define PROJECT_BACKUPS 10
#define PROJECT_MAX_SECTIONS 100000
#define PROJECT_MAX_PREVIEW 0X400000 /* 4 MB: THE PICTURE EXPLORER SHOWS */
#define PROJECT_MAX_FILE 0X20000000 /* 512 MB: ONE FILE PUT IN THE PROJECT */
#define PROJECT_MAX_PICTURE 0X1000000 /* 16 MB: SHOWN IN THE PAGE */
#define PROJECT_COPY_CHUNK 0X100000 /* COPYING FILES: 1 MB AT A TIME */
#define PROJECT_PART 0X300000 /* 3 MB: A PIECE OF A FILE FOR THE PAGE (3 X N) */
#define PROJECT_HEAVY 0X1000000 /* 16 MB OF FILES: SAVED WITHOUT COPYING THEM */
#define PROJECT_WASTE 0X4000000 /* 64 MB OF OLD PARTS: THEN THEY ARE */

static const unsigned char	G_PROJECT_MAGIC[8] = {
	'Q', 'P', 'L', 'A', 'N', 0, 0, 2
};
static const unsigned char	G_PNG_SIGNATURE[8] = {
	0X89, 'P', 'N', 'G', 0X0D, 0X0A, 0X1A, 0X0A
};
static const char			G_PROJECT_SYMBOLS[] =
	"0123456789ABCDEFGHJKMNPQRSTVWXYZ"; /* CROCKFORD: NO I L O U */

typedef struct S_SECTION
{
	DWORD				KIND;
	unsigned char		ID[PROJECT_ID];
	unsigned long long	SIZE;
	unsigned char		NONCE[CRYPTO_NONCE];
	unsigned char		TAG[CRYPTO_TAG];
	unsigned long long	OFFSET; /* WHERE THE PART ITSELF STARTS */
	unsigned long long	CHUNK; /* WHERE ITS PNG CHUNK STARTS */
}	S_SECTION;

/* WHAT LOCALFUNCTION__INDEX FINDS IN A FILE */
typedef struct S_INDEX
{
	unsigned char		HEAD[PROJECT_HEAD];
	unsigned char		SLOTS[PROJECT_MAX_SLOTS * PROJECT_SLOT];
	DWORD				SLOT_COUNT;
	S_SECTION			*LIST; /* free() IT */
	DWORD				COUNT;
	unsigned long long	START; /* WHERE "qpHd" STARTS: THE PICTURE ENDS */
	unsigned long long	FRONT; /* WHERE THE HEAD AND THE SLOTS END */
	unsigned long long	END; /* WHERE "IEND" STARTS: NEW CHUNKS GO THERE */
	unsigned long long	DEAD; /* BYTES OF CROSSED OUT PARTS ("qpNo") */
}	S_INDEX;

typedef struct S_PROJECT
{
	CRITICAL_SECTION	LOCK; /* EVERY CALL RUNS ON ITS OWN THREAD */
	int					OPEN;
	int					READONLY;
	int					GUEST; /* EDITS WITH OTHERS; ONE OF THEM SAVES */
	int					LOCKED; /* THE .lock FILE IS OURS */
	int					UNTITLED; /* NOT SAVED ANYWHERE YET: A TEMPORARY FILE */
	WCHAR				PATH[1024];
	unsigned char		HEAD[PROJECT_HEAD]; /* MAGIC, VERSION, FLAGS, ID */
	unsigned char		KEY[CRYPTO_KEY]; /* THE PROJECT KEY, WHEN PROTECTED */
	unsigned char		SLOTS[PROJECT_MAX_SLOTS * PROJECT_SLOT];
	DWORD				SLOT_COUNT;
	const char			*UNLOCKED_BY; /* "plain", "password", "usb" ... */
	S_SECTION			*KNOWN; /* THE FILE'S PARTS, AS LAST SEEN */
	DWORD				KNOWN_COUNT;
}	S_PROJECT;

static S_PROJECT	G_PROJECT;

/*
 * A FILE THE PAGE READS IN PIECES (file.part): DECRYPTED ONCE, KEPT UNTIL ITS
 * LAST PIECE, ANOTHER FILE, OR THE PROJECT CLOSES. G_PROJECT.LOCK GUARDS IT.
 */
typedef struct S_PROJECT_PART
{
	char				ID[PROJECT_ID * 2 + 1];
	unsigned char		*PLAIN;
	unsigned long long	SIZE;
}	S_PROJECT_PART;

static S_PROJECT_PART	G_PROJECT_PART;
/* ***************************** [^] STATE [^] ****************************** */

/* *************************** [v] SMALL HELPERS [v] ************************ */
static void
	LOCALFUNCTION__PUT32(unsigned char *AT, DWORD VALUE)
{
	AT[0] = (unsigned char)(VALUE & 0XFF);
	AT[1] = (unsigned char)((VALUE >> 8) & 0XFF);
	AT[2] = (unsigned char)((VALUE >> 16) & 0XFF);
	AT[3] = (unsigned char)((VALUE >> 24) & 0XFF);
}

static DWORD
	LOCALFUNCTION__GET32(const unsigned char *AT)
{
	return (
		(DWORD)AT[0] |
		((DWORD)AT[1] << 8) |
		((DWORD)AT[2] << 16) |
		((DWORD)AT[3] << 24)
	);
}

static void
	LOCALFUNCTION__PUT64(unsigned char *AT, unsigned long long VALUE)
{
	LOCALFUNCTION__PUT32(AT, (DWORD)(VALUE & 0XFFFFFFFF));
	LOCALFUNCTION__PUT32(AT + 4, (DWORD)(VALUE >> 32));
}

static unsigned long long
	LOCALFUNCTION__GET64(const unsigned char *AT)
{
	return (
		(unsigned long long)LOCALFUNCTION__GET32(AT) |
		((unsigned long long)LOCALFUNCTION__GET32(AT + 4) << 32)
	);
}

/* PNG'S CHUNK LENGTHS ARE BIG ENDIAN */
static void
	LOCALFUNCTION__PUT32_BE(unsigned char *AT, DWORD VALUE)
{
	AT[0] = (unsigned char)((VALUE >> 24) & 0XFF);
	AT[1] = (unsigned char)((VALUE >> 16) & 0XFF);
	AT[2] = (unsigned char)((VALUE >> 8) & 0XFF);
	AT[3] = (unsigned char)(VALUE & 0XFF);
}

static DWORD
	LOCALFUNCTION__GET32_BE(const unsigned char *AT)
{
	return (
		((DWORD)AT[0] << 24) |
		((DWORD)AT[1] << 16) |
		((DWORD)AT[2] << 8) |
		(DWORD)AT[3]
	);
}

/*
 * PNG'S CRC-32 OF A CHUNK (OVER ITS TYPE AND DATA), GIVEN IN PIECES: START
 * WITH 0XFFFFFFFF, FEED EVERY PIECE, THEN XOR WITH 0XFFFFFFFF
 */
static DWORD
	LOCALFUNCTION__CRC(DWORD CRC, const unsigned char *DATA, size_t SIZE)
{
	static DWORD	TABLE[256];
	static int		READY;
	DWORD			VALUE;
	int				INDEX;
	int				BIT;

	if (!READY)
	{
		for (INDEX = 0; INDEX < 256; INDEX++)
		{
			VALUE = (DWORD)INDEX;

			for (BIT = 0; BIT < 8; BIT++)
			{
				if (VALUE & 1)
					VALUE = 0XEDB88320 ^ (VALUE >> 1);
				else
					VALUE >>= 1;
			}

			TABLE[INDEX] = VALUE;
		}

		READY = 1;
	}

	while (SIZE-- > 0)
		CRC = TABLE[(CRC ^ *DATA++) & 0XFF] ^ (CRC >> 8);

	return (CRC);
}

/* WHAT A LINEAR STEP (ONE COLUMN FOR EACH BIT) MAKES OF VALUE */
static DWORD
	LOCALFUNCTION__CRC_STEP(const DWORD *STEP, DWORD VALUE)
{
	DWORD	RESULT;
	int		BIT;

	RESULT = 0;

	for (BIT = 0; BIT < 32; BIT++)
		if (VALUE & ((DWORD)1 << BIT))
			RESULT ^= STEP[BIT];

	return (RESULT);
}

/*
 * THE CRC OF A CHUNK WHOSE TYPE CHANGES FROM OLD TO NEW, WITHOUT READING ITS
 * SIZE BYTES OF DATA: A CRC IS LINEAR, SO THE DIFFERENCE OF THE TWO TYPES
 * ONLY HAS TO GO THROUGH THAT MANY ZERO BYTES (BY DOUBLING, AS zlib's
 * crc32_combine).
 */
static DWORD
	LOCALFUNCTION__CRC_RETYPE(
		DWORD CRC,
		const char *OLD,
		const char *NEW,
		unsigned long long SIZE
	)
{
	DWORD				STEP[32];
	DWORD				NEXT[32];
	DWORD				VALUE;
	unsigned long long	BITS;
	int					BIT;

	VALUE = LOCALFUNCTION__CRC(0XFFFFFFFF, (const unsigned char *)OLD, 4) ^
		LOCALFUNCTION__CRC(0XFFFFFFFF, (const unsigned char *)NEW, 4);
	STEP[0] = 0XEDB88320;

	for (BIT = 1; BIT < 32; BIT++)
		STEP[BIT] = (DWORD)1 << (BIT - 1);

	for (BITS = SIZE * 8; BITS > 0; BITS >>= 1)
	{
		if (BITS & 1)
			VALUE = LOCALFUNCTION__CRC_STEP(STEP, VALUE);

		for (BIT = 0; BIT < 32; BIT++)
			NEXT[BIT] = LOCALFUNCTION__CRC_STEP(STEP, STEP[BIT]);

		memcpy(STEP, NEXT, sizeof(STEP));
	}

	return (CRC ^ VALUE);
}

/* "0F3A..." (32 CHARACTERS AND A ZERO) FROM AN ID */
static void
	LOCALFUNCTION__ID_TEXT(const unsigned char *ID, char *TEXT)
{
	static const char	HEX[] = "0123456789abcdef";
	int					INDEX;

	for (INDEX = 0; INDEX < PROJECT_ID; INDEX++)
	{
		TEXT[INDEX * 2] = HEX[ID[INDEX] >> 4];
		TEXT[INDEX * 2 + 1] = HEX[ID[INDEX] & 0XF];
	}

	TEXT[PROJECT_ID * 2] = '\0';
}

/* 1 = THE TEXT (32 HEX CHARACTERS) IS THIS ID */
static int
	LOCALFUNCTION__ID_IS(const unsigned char *ID, const char *TEXT)
{
	char	MINE[PROJECT_ID * 2 + 1];

	if (TEXT == NULL)
		return (0);

	LOCALFUNCTION__ID_TEXT(ID, MINE);
	return (lstrcmpiA(MINE, TEXT) == 0);
}

/* READS OR WRITES EXACTLY SIZE BYTES, IN PIECES WINDOWS CAN TAKE */
static int
	LOCALFUNCTION__READ_ALL(HANDLE FILE, void *BUFFER, unsigned long long SIZE)
{
	unsigned char	*AT;
	DWORD			PIECE;
	DWORD			DONE;

	AT = (unsigned char *)BUFFER;

	while (SIZE > 0)
	{
		PIECE = PROJECT_COPY_CHUNK * 64;

		if (SIZE < PIECE)
			PIECE = (DWORD)SIZE;

		if (!ReadFile(FILE, AT, PIECE, &DONE, NULL) || (DONE != PIECE))
			return (0);

		AT += PIECE;
		SIZE -= PIECE;
	}

	return (1);
}

static int
	LOCALFUNCTION__WRITE_ALL(
		HANDLE FILE,
		const void *BUFFER,
		unsigned long long SIZE
	)
{
	const unsigned char	*AT;
	DWORD				PIECE;
	DWORD				DONE;

	AT = (const unsigned char *)BUFFER;

	while (SIZE > 0)
	{
		PIECE = PROJECT_COPY_CHUNK * 64;

		if (SIZE < PIECE)
			PIECE = (DWORD)SIZE;

		if (!WriteFile(FILE, AT, PIECE, &DONE, NULL) || (DONE != PIECE))
			return (0);

		AT += PIECE;
		SIZE -= PIECE;
	}

	return (1);
}

static int
	LOCALFUNCTION__SEEK(HANDLE FILE, unsigned long long OFFSET)
{
	LARGE_INTEGER	AT;

	AT.QuadPart = (LONGLONG)OFFSET;
	return (SetFilePointerEx(FILE, AT, NULL, FILE_BEGIN) != FALSE);
}

/* A NEW PATH: THE PROJECT'S PATH WITH TEXT AFTER IT (".lock", ".bak3") */
static WCHAR *
	LOCALFUNCTION__PATH_PLUS(const WCHAR *PATH, const WCHAR *TEXT)
{
	WCHAR	*RESULT;
	size_t	SIZE;

	SIZE = wcslen(PATH) + wcslen(TEXT) + 1;
	RESULT = (WCHAR *)malloc(SIZE * sizeof(WCHAR));

	if (RESULT != NULL)
		swprintf(RESULT, SIZE, L"%ls%ls", PATH, TEXT);

	return (RESULT);
}

/*
 * WHERE A PROJECT'S BACKUP GOES: %TEMP%\QUANTUM_PLAN\, THE PROJECT'S FILE
 * NAME, A NUMBER MADE FROM ITS WHOLE PATH (TWO PROJECTS OF ONE NAME IN TWO
 * FOLDERS STAY APART), THEN ".bak3". THE FOLDER IS MADE IF IT IS NOT THERE.
 */
static WCHAR *
	LOCALFUNCTION__BACKUP_PATH(const WCHAR *PATH, DWORD AT)
{
	WCHAR			TEMP[MAX_PATH + 1];
	const WCHAR		*NAME;
	const WCHAR		*ONE;
	unsigned long	HASH;
	WCHAR			*RESULT;
	size_t			SIZE;
	DWORD			LENGTH;

	LENGTH = GetTempPathW(MAX_PATH + 1, TEMP);

	if ((LENGTH == 0) || (LENGTH > MAX_PATH))
		return (NULL);

	/* FNV-1A OF THE PATH, CAPITALS OR NOT */
	HASH = 2166136261UL;

	for (ONE = PATH; *ONE; ONE++)
	{
		HASH ^= (unsigned long)towlower(*ONE);
		HASH = (HASH * 16777619UL) & 0XFFFFFFFFUL;
	}

	NAME = PATH;

	for (ONE = PATH; *ONE; ONE++)
		if ((*ONE == L'\\') || (*ONE == L'/'))
			NAME = ONE + 1;

	SIZE = wcslen(TEMP) + wcslen(NAME) + 48;
	RESULT = (WCHAR *)malloc(SIZE * sizeof(WCHAR));

	if (RESULT == NULL)
		return (NULL);

	swprintf(RESULT, SIZE, L"%lsQUANTUM_PLAN", TEMP);
	CreateDirectoryW(RESULT, NULL);
	swprintf(RESULT, SIZE, L"%lsQUANTUM_PLAN\\%ls.%08lx.bak%lu", TEMP, NAME, HASH, AT);
	return (RESULT);
}

/* WHERE BACKUPS WERE BEFORE: NEXT TO THE PROJECT, HIDDEN (".bak3") */
static WCHAR *
	LOCALFUNCTION__BACKUP_OLD(const WCHAR *PATH, DWORD AT)
{
	WCHAR	NAME[32];

	swprintf(NAME, 32, L".bak%lu", AT);
	return (LOCALFUNCTION__PATH_PLUS(PATH, NAME));
}

/* THE ENCRYPTED EXTRA DATA OF A SECTION: HEAD, KIND, ID (52 BYTES) */
static void
	LOCALFUNCTION__AAD(
		const unsigned char *HEAD,
		DWORD KIND,
		const unsigned char *ID,
		unsigned char *AAD
	)
{
	memcpy(AAD, HEAD, PROJECT_HEAD);
	LOCALFUNCTION__PUT32(AAD + PROJECT_HEAD, KIND);
	memcpy(AAD + PROJECT_HEAD + 4, ID, PROJECT_ID);
}

#define LOCALMACRO__AAD (PROJECT_HEAD + 4 + PROJECT_ID)

static void
	LOCALFUNCTION__BASE64(S_JSON *JSON, const unsigned char *DATA, size_t SIZE)
{
	static const char	TABLE[] =
		"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
	char				*TEXT;
	size_t				INDEX;
	size_t				AT;
	DWORD				BITS;

	TEXT = (char *)malloc(((SIZE + 2) / 3) * 4 + 1);

	if (TEXT == NULL)
	{
		JSON->FAILED = 1;
		return ;
	}

	AT = 0;

	for (INDEX = 0; INDEX < SIZE; INDEX += 3)
	{
		BITS = (DWORD)DATA[INDEX] << 16;

		if (INDEX + 1 < SIZE)
			BITS |= (DWORD)DATA[INDEX + 1] << 8;

		if (INDEX + 2 < SIZE)
			BITS |= DATA[INDEX + 2];

		TEXT[AT++] = TABLE[(BITS >> 18) & 63];
		TEXT[AT++] = TABLE[(BITS >> 12) & 63];
		TEXT[AT++] = '=';
		TEXT[AT++] = '=';

		if (INDEX + 1 < SIZE)
			TEXT[AT - 2] = TABLE[(BITS >> 6) & 63];

		if (INDEX + 2 < SIZE)
			TEXT[AT - 1] = TABLE[BITS & 63];
	}

	TEXT[AT] = '\0';
	JSON_STRING(JSON, TEXT);
	free(TEXT);
}
/* *************************** [^] SMALL HELPERS [^] ************************ */


/* ***************************** [v] INDEX [v] ****************************** */
static int
	LOCALFUNCTION__IS_PROTECTED(const unsigned char *HEAD)
{
	return ((LOCALFUNCTION__GET32(HEAD + 12) & PROJECT_PROTECTED) != 0);
}

/*
 * WALKS THE PNG'S CHUNKS: THE HEAD FROM "qpHd", THE SLOTS FROM "qpKy" AND
 * THE HEADER OF EVERY "qpSc" (SKIPPING THE PARTS THEMSELVES: A PROJECT ON A
 * SHARE IS NOT DOWNLOADED). INDEX->LIST IS A NEW ARRAY: free() IT. A CHUNK CUT
 * SHORT AT THE END (A CRASH WHILE ADDING) IS NOT COUNTED. 1 = A QUANTUM PLAN
 * FILE.
 */
static int
	LOCALFUNCTION__INDEX(HANDLE FILE, S_INDEX *INDEX)
{
	unsigned char		CHUNK[8];
	unsigned char		ONE[PROJECT_SECTION];
	LARGE_INTEGER		FILE_SIZE;
	unsigned long long	AT;
	unsigned long long	SIZE;
	S_SECTION			*SECTIONS;
	S_SECTION			*GROWN;
	DWORD				LIMIT;
	DWORD				LENGTH;
	int					HAS_HEAD;

	memset(INDEX, 0, sizeof(*INDEX));

	if (
		!GetFileSizeEx(FILE, &FILE_SIZE) ||
		!LOCALFUNCTION__SEEK(FILE, 0) ||
		!LOCALFUNCTION__READ_ALL(FILE, CHUNK, 8) ||
		(memcmp(CHUNK, G_PNG_SIGNATURE, 8) != 0)
	)
		return (0);

	SIZE = (unsigned long long)FILE_SIZE.QuadPart;
	LIMIT = 16;
	SECTIONS = (S_SECTION *)calloc(LIMIT, sizeof(S_SECTION));
	HAS_HEAD = 0;
	AT = 8;

	while ((SECTIONS != NULL) && (AT + PROJECT_CHUNK <= SIZE))
	{
		if (
			!LOCALFUNCTION__SEEK(FILE, AT) ||
			!LOCALFUNCTION__READ_ALL(FILE, CHUNK, 8)
		)
			break ;

		LENGTH = LOCALFUNCTION__GET32_BE(CHUNK);

		if (
			(memcmp(CHUNK + 4, "IEND", 4) == 0) ||
			(AT + PROJECT_CHUNK + LENGTH > SIZE)
		)
			break ;

		if ((memcmp(CHUNK + 4, "qpHd", 4) == 0) && (LENGTH == PROJECT_HEAD))
		{
			HAS_HEAD = LOCALFUNCTION__READ_ALL(FILE, INDEX->HEAD, PROJECT_HEAD);
			INDEX->START = AT;
			INDEX->FRONT = AT + PROJECT_CHUNK + LENGTH;
		}
		else if (memcmp(CHUNK + 4, "qpNo", 4) == 0)
			INDEX->DEAD += PROJECT_CHUNK + LENGTH;
		else if (
			(memcmp(CHUNK + 4, "qpKy", 4) == 0) &&
			(LENGTH % PROJECT_SLOT == 0) &&
			(LENGTH <= sizeof(INDEX->SLOTS)) &&
			LOCALFUNCTION__READ_ALL(FILE, INDEX->SLOTS, LENGTH)
		)
		{
			INDEX->SLOT_COUNT = LENGTH / PROJECT_SLOT;
			INDEX->FRONT = AT + PROJECT_CHUNK + LENGTH;
		}
		else if (
			(memcmp(CHUNK + 4, "qpSc", 4) == 0) &&
			(LENGTH >= PROJECT_SECTION) &&
			LOCALFUNCTION__READ_ALL(FILE, ONE, PROJECT_SECTION)
		)
		{
			if (INDEX->COUNT + 1 >= LIMIT)
			{
				LIMIT *= 2;
				GROWN = (S_SECTION *)realloc(
					SECTIONS,
					LIMIT * sizeof(S_SECTION)
				);

				if ((GROWN == NULL) || (LIMIT > PROJECT_MAX_SECTIONS))
				{
					free(GROWN);
					SECTIONS = NULL;
					break ;
				}

				SECTIONS = GROWN;
			}

			SECTIONS[INDEX->COUNT].KIND = LOCALFUNCTION__GET32(ONE);
			memcpy(SECTIONS[INDEX->COUNT].ID, ONE + 4, PROJECT_ID);
			memcpy(SECTIONS[INDEX->COUNT].NONCE, ONE + 20, CRYPTO_NONCE);
			memcpy(SECTIONS[INDEX->COUNT].TAG, ONE + 32, CRYPTO_TAG);
			SECTIONS[INDEX->COUNT].SIZE = LENGTH - PROJECT_SECTION;
			SECTIONS[INDEX->COUNT].CHUNK = AT;
			SECTIONS[INDEX->COUNT].OFFSET = AT + 8 + PROJECT_SECTION;
			INDEX->COUNT++;
		}

		AT += PROJECT_CHUNK + LENGTH;
	}

	INDEX->END = AT;

	if (
		(SECTIONS == NULL) ||
		!HAS_HEAD ||
		(memcmp(INDEX->HEAD, G_PROJECT_MAGIC, 8) != 0) ||
		(LOCALFUNCTION__GET32(INDEX->HEAD + 8) != PROJECT_VERSION) ||
		(LOCALFUNCTION__IS_PROTECTED(INDEX->HEAD) && !INDEX->SLOT_COUNT)
	)
	{
		free(SECTIONS);
		INDEX->COUNT = 0;
		return (0);
	}

	INDEX->LIST = SECTIONS;
	return (1);
}

/* 1 = EVERY BYTE OF A SECTION'S CHUNK IS THERE: ITS CRC IS RIGHT */
static int
	LOCALFUNCTION__SECTION_WHOLE(HANDLE FILE, const S_SECTION *SECTION)
{
	unsigned char		BYTES[4];
	unsigned char		*BUFFER;
	unsigned long long	LEFT;
	DWORD				CRC;
	DWORD				PIECE;
	int					OK;

	BUFFER = (unsigned char *)malloc(PROJECT_COPY_CHUNK);
	LEFT = 4 + PROJECT_SECTION + SECTION->SIZE;
	CRC = 0XFFFFFFFF;
	OK = (BUFFER != NULL) && LOCALFUNCTION__SEEK(FILE, SECTION->CHUNK + 4);

	while (OK && (LEFT > 0))
	{
		PIECE = PROJECT_COPY_CHUNK;

		if (LEFT < PIECE)
			PIECE = (DWORD)LEFT;

		OK = LOCALFUNCTION__READ_ALL(FILE, BUFFER, PIECE);

		if (OK)
			CRC = LOCALFUNCTION__CRC(CRC, BUFFER, PIECE);

		LEFT -= PIECE;
	}

	OK = OK && LOCALFUNCTION__READ_ALL(FILE, BYTES, 4) &&
		(LOCALFUNCTION__GET32_BE(BYTES) == (CRC ^ 0XFFFFFFFF));
	free(BUFFER);
	return (OK);
}

/*
 * THE DATA SECTION OF AN INDEX, OR NULL. THERE IS ONE; A SECOND ONE MEANS A
 * SAVE WAS CUT OFF BETWEEN WRITING THE NEW DATA AND CROSSING OUT THE OLD: THE
 * LAST ONE THAT IS WHOLE COUNTS.
 */
static const S_SECTION *
	LOCALFUNCTION__DATA_OF(HANDLE FILE, const S_INDEX *INDEX)
{
	const S_SECTION	*FIRST;
	DWORD			AT;

	FIRST = NULL;

	for (AT = 0; (FIRST == NULL) && (AT < INDEX->COUNT); AT++)
		if (INDEX->LIST[AT].KIND == PROJECT_KIND_DATA)
			FIRST = &INDEX->LIST[AT];

	for (AT = INDEX->COUNT; (FIRST != NULL) && (AT > 0); AT--)
	{
		if (INDEX->LIST[AT - 1].KIND != PROJECT_KIND_DATA)
			continue ;

		if (
			(&INDEX->LIST[AT - 1] == FIRST) ||
			LOCALFUNCTION__SECTION_WHOLE(FILE, &INDEX->LIST[AT - 1])
		)
			return (&INDEX->LIST[AT - 1]);
	}

	return (FIRST);
}

/*
 * READS ONE SECTION INTO A NEW BUFFER WITH A ZERO AFTER IT (free() IT),
 * DECRYPTED WHEN THE HEAD SAYS PROTECTED. NULL: A WRONG KEY, CHANGED BYTES
 * OR NO MEMORY.
 */
static unsigned char *
	LOCALFUNCTION__SECTION_OPEN(
		HANDLE FILE,
		const unsigned char *HEAD,
		const unsigned char *KEY,
		const S_SECTION *SECTION
	)
{
	unsigned char	AAD[LOCALMACRO__AAD];
	unsigned char	*SEALED;
	unsigned char	*PLAIN;

	if (SECTION->SIZE > PROJECT_MAX_FILE)
		return (NULL);

	SEALED = (unsigned char *)malloc((size_t)SECTION->SIZE + 1);

	if (
		(SEALED == NULL) ||
		!LOCALFUNCTION__SEEK(FILE, SECTION->OFFSET) ||
		!LOCALFUNCTION__READ_ALL(FILE, SEALED, SECTION->SIZE)
	)
	{
		free(SEALED);
		return (NULL);
	}

	SEALED[SECTION->SIZE] = '\0';

	if (!LOCALFUNCTION__IS_PROTECTED(HEAD))
		return (SEALED);

	PLAIN = (unsigned char *)malloc((size_t)SECTION->SIZE + 1);
	LOCALFUNCTION__AAD(HEAD, SECTION->KIND, SECTION->ID, AAD);

	if (
		(PLAIN == NULL) ||
		(
			(SECTION->SIZE > 0) &&
			!CRYPTO_OPEN(
				KEY,
				SECTION->NONCE,
				AAD,
				LOCALMACRO__AAD,
				SEALED,
				(ULONG)SECTION->SIZE,
				PLAIN,
				SECTION->TAG
			)
		)
	)
	{
		free(SEALED);
		free(PLAIN);
		return (NULL);
	}

	free(SEALED);
	PLAIN[SECTION->SIZE] = '\0';
	return (PLAIN);
}
/* ***************************** [^] INDEX [^] ****************************** */

/* ***************************** [v] SLOTS [v] ****************************** */
/* THE TEXT A SLOT'S KEY IS MADE FROM: A USB KEY'S SECRET IN HEX */
static void
	LOCALFUNCTION__SECRET_TEXT(const unsigned char *SECRET, char *TEXT)
{
	int	AT;

	for (AT = 0; AT < USBKEY_SECRET; AT++)
		snprintf(TEXT + AT * 2, 3, "%02x", SECRET[AT]);
}

/*
 * A RECOVERY CODE AS TYPED ("k7q2m-0abcd ...") TO ITS 25 SYMBOLS: CAPITALS,
 * NO DASHES OR SPACES, O IS 0, I AND L ARE 1. 0 = NOT A RECOVERY CODE.
 */
static int
	LOCALFUNCTION__RECOVERY_CLEAN(const char *TYPED, char *CLEAN)
{
	int		COUNT;
	char	ONE;

	COUNT = 0;

	for (; (TYPED != NULL) && (*TYPED != '\0'); TYPED++)
	{
		ONE = (char)toupper((unsigned char)*TYPED);

		if ((ONE == '-') || (ONE == ' '))
			continue ;

		if (ONE == 'O')
			ONE = '0';

		if ((ONE == 'I') || (ONE == 'L'))
			ONE = '1';

		if ((strchr(G_PROJECT_SYMBOLS, ONE) == NULL) || (COUNT >= 25))
			return (0);

		CLEAN[COUNT++] = ONE;
	}

	CLEAN[COUNT] = '\0';
	return (COUNT == PROJECT_RECOVERY);
}

/* A NEW RECOVERY CODE: XXXXX-XXXXX-XXXXX-XXXXX-XXXXX (30 CHARACTERS) */
static int
	LOCALFUNCTION__RECOVERY_NEW(char *CODE)
{
	unsigned char	RANDOM[PROJECT_RECOVERY];
	int				AT;
	int				OUT_AT;

	if (!CRYPTO_RANDOM(RANDOM, PROJECT_RECOVERY))
		return (0);

	OUT_AT = 0;

	for (AT = 0; AT < PROJECT_RECOVERY; AT++)
	{
		if ((AT > 0) && (AT % 5 == 0))
			CODE[OUT_AT++] = '-';

		CODE[OUT_AT++] = G_PROJECT_SYMBOLS[RANDOM[AT] & 31];
	}

	CODE[OUT_AT] = '\0';
	CRYPTO_WIPE(RANDOM, sizeof(RANDOM));
	return (1);
}

/*
 * FILLS ONE SLOT: THE PROJECT KEY LOCKED WITH SECRET (A PASSWORD, A USB
 * KEY'S SECRET IN HEX OR A CLEAN RECOVERY CODE). ID NULL: A RANDOM ONE.
 */
static int
	LOCALFUNCTION__SLOT_MAKE(
		unsigned char *SLOT,
		DWORD KIND,
		const unsigned char *ID,
		const char *SECRET,
		const char *LABEL,
		const unsigned char *HEAD,
		const unsigned char *KEY
	)
{
	unsigned char	AAD[PROJECT_HEAD + PROJECT_SLOT_AAD];
	unsigned char	LOCK[CRYPTO_KEY];
	DWORD			ROUNDS;
	int				OK;

	ROUNDS = CRYPTO_ITERATIONS;

	if ((KIND == PROJECT_SLOT_USB) || (KIND == PROJECT_SLOT_OPEN))
		ROUNDS = PROJECT_USB_ROUNDS;

	memset(SLOT, 0, PROJECT_SLOT);
	LOCALFUNCTION__PUT32(SLOT, KIND);
	LOCALFUNCTION__PUT32(SLOT + 4, ROUNDS);

	if (ID != NULL)
		memcpy(SLOT + 8, ID, PROJECT_ID);
	else if (!CRYPTO_RANDOM(SLOT + 8, PROJECT_ID))
		return (0);

	if (LABEL != NULL)
		strncpy((char *)SLOT + 100, LABEL, PROJECT_SLOT_LABEL - 1);

	memcpy(AAD, HEAD, PROJECT_HEAD);
	memcpy(AAD + PROJECT_HEAD, SLOT, PROJECT_SLOT_AAD);
	OK = CRYPTO_RANDOM(SLOT + 24, CRYPTO_SALT + CRYPTO_NONCE) &&
		CRYPTO_DERIVE(SECRET, SLOT + 24, ROUNDS, LOCK) &&
		CRYPTO_SEAL(
			LOCK,
			SLOT + 40,
			AAD,
			sizeof(AAD),
			KEY,
			CRYPTO_KEY,
			SLOT + 68,
			SLOT + 52
		);
	CRYPTO_WIPE(LOCK, sizeof(LOCK));
	return (OK);
}

/* 1 = SECRET OPENS THE SLOT; KEY GETS THE PROJECT KEY */
static int
	LOCALFUNCTION__SLOT_TRY(
		const unsigned char *SLOT,
		const char *SECRET,
		const unsigned char *HEAD,
		unsigned char *KEY
	)
{
	unsigned char	AAD[PROJECT_HEAD + PROJECT_SLOT_AAD];
	unsigned char	LOCK[CRYPTO_KEY];
	DWORD			ROUNDS;
	int				OK;

	ROUNDS = LOCALFUNCTION__GET32(SLOT + 4);

	if ((ROUNDS == 0) || (ROUNDS > 10000000))
		return (0);

	memcpy(AAD, HEAD, PROJECT_HEAD);
	memcpy(AAD + PROJECT_HEAD, SLOT, PROJECT_SLOT_AAD);
	OK = CRYPTO_DERIVE(SECRET, SLOT + 24, ROUNDS, LOCK) &&
		CRYPTO_OPEN(
			LOCK,
			SLOT + 40,
			AAD,
			sizeof(AAD),
			SLOT + 68,
			CRYPTO_KEY,
			KEY,
			SLOT + 52
		);
	CRYPTO_WIPE(LOCK, sizeof(LOCK));
	return (OK);
}

/*
 * TRIES EVERY WAY IN THAT WAS GIVEN: THE USB KEYS PLUGGED IN FIRST, THEN
 * PASSWORD, THEN RECOVERY (EITHER MAY BE NULL). *BY SAYS WHICH ONE WORKED.
 * 1 = KEY HOLDS THE PROJECT KEY.
 */
static int
	LOCALFUNCTION__UNLOCK(
		const unsigned char *HEAD,
		const unsigned char *SLOTS,
		DWORD SLOT_COUNT,
		const char *PASSWORD,
		const char *RECOVERY,
		unsigned char *KEY,
		const char **BY
	)
{
	S_USBKEY	PLUGGED[USBKEY_MAX];
	char		TEXT[USBKEY_SECRET * 2 + 1];
	char		CLEAN[PROJECT_RECOVERY + 1];
	const char	*SECRET;
	const char	*NAME;
	DWORD		KIND;
	DWORD		AT;
	int			COUNT;
	int			ONE;
	int			ROUND;
	int			OK;

	COUNT = USBKEY_PLUGGED(PLUGGED, USBKEY_MAX);
	OK = 0;

	for (AT = 0; !OK && (AT < SLOT_COUNT); AT++)
	{
		if (LOCALFUNCTION__GET32(SLOTS + AT * PROJECT_SLOT) != PROJECT_SLOT_USB)
			continue ;

		for (ONE = 0; !OK && (ONE < COUNT); ONE++)
		{
			if (
				memcmp(
					SLOTS + AT * PROJECT_SLOT + 8,
					PLUGGED[ONE].ID,
					USBKEY_ID
				) != 0
			)
				continue ;

			LOCALFUNCTION__SECRET_TEXT(PLUGGED[ONE].SECRET, TEXT);
			OK = LOCALFUNCTION__SLOT_TRY(
				SLOTS + AT * PROJECT_SLOT,
				TEXT,
				HEAD,
				KEY
			);
			*BY = "usb";
		}
	}

	CRYPTO_WIPE(PLUGGED, sizeof(PLUGGED));
	CRYPTO_WIPE(TEXT, sizeof(TEXT));

	/* ROUND 0: THE PASSWORD SLOTS, ROUND 1: THE RECOVERY SLOT */
	for (ROUND = 0; !OK && (ROUND < 2); ROUND++)
	{
		KIND = PROJECT_SLOT_PASSWORD;
		SECRET = PASSWORD;
		NAME = "password";

		if (ROUND == 1)
		{
			KIND = PROJECT_SLOT_RECOVERY;
			SECRET = NULL;
			NAME = "recovery";

			if (LOCALFUNCTION__RECOVERY_CLEAN(RECOVERY, CLEAN))
				SECRET = CLEAN;
		}

		if ((SECRET == NULL) || (SECRET[0] == '\0'))
			continue ;

		for (AT = 0; !OK && (AT < SLOT_COUNT); AT++)
		{
			if (LOCALFUNCTION__GET32(SLOTS + AT * PROJECT_SLOT) != KIND)
				continue ;

			OK = LOCALFUNCTION__SLOT_TRY(
				SLOTS + AT * PROJECT_SLOT,
				SECRET,
				HEAD,
				KEY
			);
			*BY = NAME;
		}
	}

	CRYPTO_WIPE(CLEAN, sizeof(CLEAN));

	if (!OK)
		CRYPTO_WIPE(KEY, CRYPTO_KEY);

	return (OK);
}

/* THE SLOTS WITHOUT THE ONES OF KIND (AND ID, WHEN ID IS NOT NULL) */
static void
	LOCALFUNCTION__SLOTS_DROP(
		unsigned char *SLOTS,
		DWORD *COUNT,
		DWORD KIND,
		const unsigned char *ID
	)
{
	DWORD	AT;
	DWORD	KEPT;

	KEPT = 0;

	for (AT = 0; AT < *COUNT; AT++)
	{
		if (
			(LOCALFUNCTION__GET32(SLOTS + AT * PROJECT_SLOT) == KIND) &&
			(
				(ID == NULL) ||
				(memcmp(SLOTS + AT * PROJECT_SLOT + 8, ID, PROJECT_ID) == 0)
			)
		)
			continue ;

		if (KEPT != AT)
			memcpy(
				SLOTS + KEPT * PROJECT_SLOT,
				SLOTS + AT * PROJECT_SLOT,
				PROJECT_SLOT
			);

		KEPT++;
	}

	*COUNT = KEPT;
}
/* ***************************** [^] SLOTS [^] ****************************** */

/* ***************************** [v] WRITING [v] **************************** */
/* ONE WHOLE PNG CHUNK: LENGTH, TYPE, DATA (IN TWO PIECES) AND ITS CRC */
static int
	LOCALFUNCTION__CHUNK_WRITE(
		HANDLE FILE,
		const char *TYPE,
		const unsigned char *FIRST,
		DWORD FIRST_SIZE,
		const unsigned char *SECOND,
		unsigned long long SECOND_SIZE
	)
{
	unsigned char	BYTES[8];
	DWORD			CRC;

	if (FIRST_SIZE + SECOND_SIZE > 0X7FFFFFFF)
		return (0);

	LOCALFUNCTION__PUT32_BE(BYTES, (DWORD)(FIRST_SIZE + SECOND_SIZE));
	memcpy(BYTES + 4, TYPE, 4);
	CRC = LOCALFUNCTION__CRC(0XFFFFFFFF, BYTES + 4, 4);
	CRC = LOCALFUNCTION__CRC(CRC, FIRST, FIRST_SIZE);

	if (SECOND_SIZE > 0)
		CRC = LOCALFUNCTION__CRC(CRC, SECOND, (size_t)SECOND_SIZE);

	if (
		!LOCALFUNCTION__WRITE_ALL(FILE, BYTES, 8) ||
		!LOCALFUNCTION__WRITE_ALL(FILE, FIRST, FIRST_SIZE) ||
		!LOCALFUNCTION__WRITE_ALL(FILE, SECOND, SECOND_SIZE)
	)
		return (0);

	LOCALFUNCTION__PUT32_BE(BYTES, CRC ^ 0XFFFFFFFF);
	return (LOCALFUNCTION__WRITE_ALL(FILE, BYTES, 4));
}

static int
	LOCALFUNCTION__IEND_WRITE(HANDLE FILE)
{
	return (LOCALFUNCTION__CHUNK_WRITE(FILE, "IEND", NULL, 0, NULL, 0));
}

/* WRITES PLAIN AS ONE "qpSc" CHUNK AT THE FILE'S POSITION (ENCRYPTED IF SO) */
static int
	LOCALFUNCTION__SECTION_WRITE(
		HANDLE FILE,
		const unsigned char *HEAD,
		const unsigned char *KEY,
		DWORD KIND,
		const unsigned char *ID,
		const unsigned char *PLAIN,
		unsigned long long SIZE
	)
{
	unsigned char	ONE[PROJECT_SECTION];
	unsigned char	AAD[LOCALMACRO__AAD];
	unsigned char	*SEALED;
	int				OK;

	memset(ONE, 0, sizeof(ONE));
	LOCALFUNCTION__PUT32(ONE, KIND);
	memcpy(ONE + 4, ID, PROJECT_ID);

	/* NOT PROTECTED: THE PART AS IT IS, NONCE AND TAG STAY ZERO */
	if (!LOCALFUNCTION__IS_PROTECTED(HEAD))
		return (
			LOCALFUNCTION__CHUNK_WRITE(
				FILE,
				"qpSc",
				ONE,
				PROJECT_SECTION,
				PLAIN,
				SIZE
			)
		);

	if (!CRYPTO_RANDOM(ONE + 20, CRYPTO_NONCE))
		return (0);

	SEALED = (unsigned char *)malloc((size_t)SIZE + 1);

	if (SEALED == NULL)
		return (0);

	LOCALFUNCTION__AAD(HEAD, KIND, ID, AAD);
	OK = 1;

	if (SIZE > 0)
		OK = CRYPTO_SEAL(
			KEY,
			ONE + 20,
			AAD,
			LOCALMACRO__AAD,
			PLAIN,
			(ULONG)SIZE,
			SEALED,
			ONE + 32
		);

	OK = OK && LOCALFUNCTION__CHUNK_WRITE(
		FILE,
		"qpSc",
		ONE,
		PROJECT_SECTION,
		SEALED,
		SIZE
	);
	free(SEALED);
	return (OK);
}

/* COPIES SIZE BYTES OF FROM AT OFFSET TO THE POSITION OF TO, AS THEY ARE */
static int
	LOCALFUNCTION__RANGE_COPY(
		HANDLE FROM,
		HANDLE TO,
		unsigned long long OFFSET,
		unsigned long long SIZE,
		unsigned char *BUFFER
	)
{
	DWORD	PIECE;

	if (!LOCALFUNCTION__SEEK(FROM, OFFSET))
		return (0);

	while (SIZE > 0)
	{
		PIECE = PROJECT_COPY_CHUNK;

		if (SIZE < PIECE)
			PIECE = (DWORD)SIZE;

		if (
			!LOCALFUNCTION__READ_ALL(FROM, BUFFER, PIECE) ||
			!LOCALFUNCTION__WRITE_ALL(TO, BUFFER, PIECE)
		)
			return (0);

		SIZE -= PIECE;
	}

	return (1);
}

/* COPIES A SECTION'S WHOLE CHUNK TO THE OTHER FILE AS IT IS: NOT DECRYPTED */
static int
	LOCALFUNCTION__SECTION_COPY(
		HANDLE FROM,
		HANDLE TO,
		const S_SECTION *SECTION,
		unsigned char *BUFFER
	)
{
	return (
		LOCALFUNCTION__RANGE_COPY(
			FROM,
			TO,
			SECTION->CHUNK,
			PROJECT_CHUNK + PROJECT_SECTION + SECTION->SIZE,
			BUFFER
		)
	);
}

/*
 * THE PICTURE THE FILE SHOWS: PNG BYTES FROM THE PAGE (BASE64, A PICTURE OF
 * THE MAP), OR THE PROJECT PICTURE BUILT INTO THE EXE (PROJECT_PNG). *SIZE IS
 * ITS LENGTH WITHOUT ITS "IEND" CHUNK. A NEW BUFFER (free() IT), OR NULL.
 */
static unsigned char *
	LOCALFUNCTION__PREVIEW(const char *BASE64, DWORD *SIZE)
{
	static const char	TABLE[] =
		"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
	unsigned char		*PICTURE;
	const char			*FOUND;
	HRSRC				RESOURCE;
	HGLOBAL				LOADED;
	DWORD				BITS;
	DWORD				AT;
	DWORD				LENGTH;
	int					HAVE;

	PICTURE = NULL;
	*SIZE = 0;

	if ((BASE64 != NULL) && (strlen(BASE64) / 4 * 3 < PROJECT_MAX_PREVIEW))
	{
		PICTURE = (unsigned char *)malloc(strlen(BASE64) / 4 * 3 + 3);
		BITS = 0;
		HAVE = 0;

		for (; (PICTURE != NULL) && (*BASE64 != '\0'); BASE64++)
		{
			FOUND = strchr(TABLE, *BASE64);

			if ((FOUND == NULL) || (*BASE64 == '='))
				continue ;

			BITS = (BITS << 6) | (DWORD)(FOUND - TABLE);
			HAVE += 6;

			if (HAVE >= 8)
			{
				HAVE -= 8;
				PICTURE[(*SIZE)++] = (unsigned char)((BITS >> HAVE) & 0XFF);
			}
		}
	}
	else
	{
		RESOURCE = FindResourceW(NULL, L"PROJECT_PNG", (LPCWSTR)RT_RCDATA);
		LOADED = NULL;

		if (RESOURCE != NULL)
			LOADED = LoadResource(NULL, RESOURCE);

		if (LOADED != NULL)
		{
			*SIZE = SizeofResource(NULL, RESOURCE);
			PICTURE = (unsigned char *)malloc(*SIZE + 1);

			if (PICTURE != NULL)
				memcpy(PICTURE, LockResource(LOADED), *SIZE);
		}
	}

	if (
		(PICTURE == NULL) ||
		(*SIZE < 8 + PROJECT_CHUNK) ||
		(memcmp(PICTURE, G_PNG_SIGNATURE, 8) != 0)
	)
	{
		free(PICTURE);
		*SIZE = 0;
		return (NULL);
	}

	/* UP TO ITS "IEND": OUR CHUNKS GO BEFORE THE END */
	AT = 8;

	while (AT + PROJECT_CHUNK <= *SIZE)
	{
		LENGTH = LOCALFUNCTION__GET32_BE(PICTURE + AT);

		if (
			(memcmp(PICTURE + AT + 4, "IEND", 4) == 0) ||
			(AT + PROJECT_CHUNK + LENGTH > *SIZE)
		)
			break ;

		AT += PROJECT_CHUNK + LENGTH;
	}

	*SIZE = AT;
	return (PICTURE);
}

/* 1 = THE ID IS IN THE PAGE'S LIST OF FILES IT STILL USES (NULL: ALL) */
static int
	LOCALFUNCTION__KEPT(wv_value *KEEP, const unsigned char *ID)
{
	int	INDEX;

	if (KEEP == NULL)
		return (1);

	for (INDEX = 0; INDEX < wv_count(KEEP); INDEX++)
		if (LOCALFUNCTION__ID_IS(ID, wv_string(wv_at(KEEP, INDEX))))
			return (1);

	return (0);
}


/*
 * HOW A NEW FILE IS WRITTEN: THE HEAD, THE SLOTS (THEY GO OUT WHEN THE
 * HEAD IS PROTECTED) AND THE PROJECT KEY. OLD_HEAD AND OLD_KEY ARE SET
 * WHEN PROTECTION IS TURNED ON OR OFF: EVERY FILE IS THEN READ WITH THE OLD
 * ONES AND WRITTEN AGAIN WITH THE NEW ONES, INSTEAD OF BEING COPIED.
 */
typedef struct S_WRITE
{
	const unsigned char	*HEAD;
	const unsigned char	*KEY;
	const unsigned char	*SLOTS;
	DWORD				SLOT_COUNT;
	const unsigned char	*OLD_HEAD;
	const unsigned char	*OLD_KEY;
}	S_WRITE;

/* THE HEAD AND, WHEN IT IS PROTECTED, ITS "qpKy" CHUNK */
static int
	LOCALFUNCTION__HEAD_WRITE(HANDLE FILE, const S_WRITE *HOW)
{
	if (
		!LOCALFUNCTION__CHUNK_WRITE(
			FILE, "qpHd", HOW->HEAD, PROJECT_HEAD, NULL, 0
		)
	)
		return (0);

	if (!LOCALFUNCTION__IS_PROTECTED(HOW->HEAD))
		return (1);

	return (
		LOCALFUNCTION__CHUNK_WRITE(
			FILE,
			"qpKy",
			HOW->SLOTS,
			HOW->SLOT_COUNT * PROJECT_SLOT,
			NULL,
			0
		)
	);
}

/* ONE FILE OF SOURCE, READ WITH THE OLD HEAD AND WRITTEN WITH THE NEW ONE */
static int
	LOCALFUNCTION__SECTION_RECODE(
		HANDLE SOURCE,
		HANDLE TO,
		const S_WRITE *HOW,
		const S_SECTION *SECTION
	)
{
	unsigned char	*PLAIN;
	int				OK;

	PLAIN = LOCALFUNCTION__SECTION_OPEN(
		SOURCE,
		HOW->OLD_HEAD,
		HOW->OLD_KEY,
		SECTION
	);

	if (PLAIN == NULL)
		return (0);

	OK = LOCALFUNCTION__SECTION_WRITE(
		TO,
		HOW->HEAD,
		HOW->KEY,
		SECTION->KIND,
		SECTION->ID,
		PLAIN,
		SECTION->SIZE
	);
	CRYPTO_WIPE(PLAIN, (size_t)SECTION->SIZE);
	free(PLAIN);
	return (OK);
}

/*
 * A WHOLE NEW FILE AT TARGET: THE PICTURE, THE HEAD, THE DATA (DOC), THEN
 * THE FILES OF SOURCE THAT KEEP NAMES (SOURCE NULL: NONE), THEN "IEND".
 * 0 = IT COULD NOT BE WRITTEN, AND IT IS DELETED AGAIN.
 */
static int
	LOCALFUNCTION__WRITE_FILE(
		const WCHAR *TARGET,
		const S_WRITE *HOW,
		const char *DOC,
		const char *PREVIEW,
		HANDLE SOURCE,
		const S_INDEX *INDEX,
		wv_value *KEEP
	)
{
	unsigned char	ZERO[PROJECT_ID];
	unsigned char	*BUFFER;
	unsigned char	*PICTURE;
	DWORD			PICTURE_SIZE;
	HANDLE			FILE;
	DWORD			AT;
	int				OK;

	PICTURE = LOCALFUNCTION__PREVIEW(PREVIEW, &PICTURE_SIZE);

	if ((PICTURE == NULL) && (PREVIEW != NULL))
		PICTURE = LOCALFUNCTION__PREVIEW(NULL, &PICTURE_SIZE);

	if (PICTURE == NULL)
	{
		SetLastError(ERROR_RESOURCE_DATA_NOT_FOUND);
		return (0);
	}

	FILE = CreateFileW(
		TARGET,
		GENERIC_WRITE,
		0,
		NULL,
		CREATE_ALWAYS,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (FILE == INVALID_HANDLE_VALUE)
	{
		free(PICTURE);
		return (0);
	}

	BUFFER = (unsigned char *)malloc(PROJECT_COPY_CHUNK);
	memset(ZERO, 0, sizeof(ZERO));
	OK = (BUFFER != NULL) &&
		LOCALFUNCTION__WRITE_ALL(FILE, PICTURE, PICTURE_SIZE) &&
		LOCALFUNCTION__HEAD_WRITE(FILE, HOW) &&
		LOCALFUNCTION__SECTION_WRITE(
			FILE,
			HOW->HEAD,
			HOW->KEY,
			PROJECT_KIND_DATA,
			ZERO,
			(const unsigned char *)DOC,
			strlen(DOC)
		);

	for (AT = 0; OK && (SOURCE != NULL) && (AT < INDEX->COUNT); AT++)
	{
		if (
			(INDEX->LIST[AT].KIND != PROJECT_KIND_FILE) ||
			!LOCALFUNCTION__KEPT(KEEP, INDEX->LIST[AT].ID)
		)
			continue ;

		if (HOW->OLD_HEAD != NULL)
			OK = LOCALFUNCTION__SECTION_RECODE(
				SOURCE,
				FILE,
				HOW,
				&INDEX->LIST[AT]
			);
		else
			OK = LOCALFUNCTION__SECTION_COPY(
				SOURCE,
				FILE,
				&INDEX->LIST[AT],
				BUFFER
			);
	}

	OK = OK && LOCALFUNCTION__IEND_WRITE(FILE) && FlushFileBuffers(FILE);
	CloseHandle(FILE);
	free(BUFFER);
	free(PICTURE);

	if (!OK)
		DeleteFileW(TARGET);

	return (OK);
}

/*
 * THE SAME FILE WITH NEW SLOTS: THE PICTURE, THE NEW "qpKy" AND EVERY PART
 * ARE COPIED AS THEY ARE (THE PROJECT KEY DOES NOT CHANGE). A FILE OF
 * ANOTHER HEAD (AN OLD BACKUP) IS LEFT ALONE. 1 = DONE OR LEFT ALONE.
 */
static int
	LOCALFUNCTION__RESLOT(const WCHAR *PATH, const S_WRITE *HOW)
{
	S_INDEX			INDEX;
	const S_SECTION	*DATA;
	WCHAR			*TEMP;
	unsigned char	*BUFFER;
	HANDLE			SOURCE;
	HANDLE			FILE;
	DWORD			ATTRIBUTES;
	DWORD			AT;
	int				OK;

	SOURCE = CreateFileW(
		PATH,
		GENERIC_READ,
		FILE_SHARE_READ,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (SOURCE == INVALID_HANDLE_VALUE)
		return (GetLastError() == ERROR_FILE_NOT_FOUND);

	if (
		!LOCALFUNCTION__INDEX(SOURCE, &INDEX) ||
		(memcmp(INDEX.HEAD, HOW->HEAD, PROJECT_HEAD) != 0) ||
		(INDEX.START > PROJECT_MAX_PREVIEW + 1024)
	)
	{
		free(INDEX.LIST);
		CloseHandle(SOURCE);
		return (1);
	}

	DATA = LOCALFUNCTION__DATA_OF(SOURCE, &INDEX);
	TEMP = LOCALFUNCTION__PATH_PLUS(PATH, L".saving");
	BUFFER = (unsigned char *)malloc(PROJECT_COPY_CHUNK);
	FILE = INVALID_HANDLE_VALUE;

	/* A BACKUP IS HIDDEN: THE NEW ONE TOO */
	ATTRIBUTES = GetFileAttributesW(PATH);

	if (ATTRIBUTES == INVALID_FILE_ATTRIBUTES)
		ATTRIBUTES = FILE_ATTRIBUTE_NORMAL;

	ATTRIBUTES &= FILE_ATTRIBUTE_HIDDEN;

	if (ATTRIBUTES == 0)
		ATTRIBUTES = FILE_ATTRIBUTE_NORMAL;

	if ((TEMP != NULL) && (BUFFER != NULL))
		FILE = CreateFileW(
			TEMP,
			GENERIC_WRITE,
			0,
			NULL,
			CREATE_ALWAYS,
			ATTRIBUTES,
			NULL
		);

	/* THE PICTURE: EVERYTHING BEFORE "qpHd" */
	OK = (FILE != INVALID_HANDLE_VALUE) &&
		LOCALFUNCTION__RANGE_COPY(SOURCE, FILE, 0, INDEX.START, BUFFER) &&
		LOCALFUNCTION__HEAD_WRITE(FILE, HOW);

	for (AT = 0; OK && (AT < INDEX.COUNT); AT++)
	{
		if (
			(INDEX.LIST[AT].KIND == PROJECT_KIND_DATA) &&
			(&INDEX.LIST[AT] != DATA)
		)
			continue ;

		OK = LOCALFUNCTION__SECTION_COPY(
			SOURCE,
			FILE,
			&INDEX.LIST[AT],
			BUFFER
		);
	}

	OK = OK && LOCALFUNCTION__IEND_WRITE(FILE) && FlushFileBuffers(FILE);
	CloseHandle(SOURCE);

	if (FILE != INVALID_HANDLE_VALUE)
		CloseHandle(FILE);

	OK = OK && MoveFileExW(
		TEMP,
		PATH,
		MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH
	);

	if (!OK && (TEMP != NULL))
		DeleteFileW(TEMP);

	free(INDEX.LIST);
	free(TEMP);
	free(BUFFER);
	return (OK);
}
/* ***************************** [^] WRITING [^] **************************** */

/* *********************** [v] THE SESSION FOLDER [v] *********************** */
#define SHARED_MAGIC "QPE1" /* AN ENCRYPTED FILE OF THE SESSION FOLDER */

/*
 * PUTS TEMP IN THE PLACE OF PATH. WINDOWS SAYS NO WHILE SOMEONE ELSE ON THE
 * SHARE IS READING PATH; THEY ARE DONE IN A MOMENT, SO IT IS TRIED AGAIN.
 */
static int
	LOCALFUNCTION__FILE_SWAP(const WCHAR *TEMP, const WCHAR *PATH, DWORD FLAGS)
{
	DWORD	ERROR_CODE;
	int		TRY;

	ERROR_CODE = 0;

	for (TRY = 0; TRY < 20; TRY++)
	{
		if (MoveFileExW(TEMP, PATH, FLAGS | MOVEFILE_REPLACE_EXISTING))
			return (1);

		ERROR_CODE = GetLastError();

		if (
			(ERROR_CODE != ERROR_ACCESS_DENIED) &&
			(ERROR_CODE != ERROR_SHARING_VIOLATION)
		)
			break ;

		Sleep(10 + TRY * 8);
	}

	SetLastError(ERROR_CODE);
	return (0);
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

/*
 * WRITES ONE FILE OF THE SESSION FOLDER WHOLE (A TEMPORARY ONE FIRST, THEN
 * RENAMED: NOBODY READS IT HALF WRITTEN). A PROTECTED PROJECT'S ARE
 * ENCRYPTED WITH THE PROJECT KEY: "QPE1", NONCE, TAG, THE DATA. ITS NAME IS
 * CHECKED WITH IT, SO ONE FILE CAN NOT STAND IN FOR ANOTHER. 1 = DONE.
 */
static int
	LOCALFUNCTION__SHARED_WRITE(
		const WCHAR *PATH,
		const char *NAME,
		const unsigned char *PLAIN,
		unsigned long long SIZE
	)
{
	unsigned char	HEAD[PROJECT_HEAD];
	unsigned char	KEY[CRYPTO_KEY];
	unsigned char	NONCE[CRYPTO_NONCE];
	unsigned char	TAG[CRYPTO_TAG];
	unsigned char	*SEALED;
	WCHAR			TEMP[1300];
	HANDLE			FILE;
	DWORD			ERROR_CODE;
	int				OK;

	EnterCriticalSection(&G_PROJECT.LOCK);
	memcpy(HEAD, G_PROJECT.HEAD, PROJECT_HEAD);
	memcpy(KEY, G_PROJECT.KEY, CRYPTO_KEY);
	LeaveCriticalSection(&G_PROJECT.LOCK);
	SEALED = NULL;
	OK = 1;

	if (LOCALFUNCTION__IS_PROTECTED(HEAD))
	{
		SEALED = (unsigned char *)malloc((size_t)SIZE + 1);
		OK = (SEALED != NULL) &&
			CRYPTO_RANDOM(NONCE, CRYPTO_NONCE) &&
			CRYPTO_SEAL(
				KEY,
				NONCE,
				(const unsigned char *)NAME,
				(ULONG)strlen(NAME),
				PLAIN,
				(ULONG)SIZE,
				SEALED,
				TAG
			);
	}

	CRYPTO_WIPE(KEY, sizeof(KEY));

	if (!OK)
	{
		free(SEALED);
		SetLastError(ERROR_NOT_ENOUGH_MEMORY);
		return (0);
	}

	_snwprintf(
		TEMP,
		1300,
		L"%ls.%lu.%lu.tmp",
		PATH,
		GetCurrentProcessId(),
		GetCurrentThreadId()
	);
	TEMP[1299] = L'\0';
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
	{
		ERROR_CODE = GetLastError();
		free(SEALED);
		SetLastError(ERROR_CODE);
		return (0);
	}

	if (SEALED != NULL)
		OK = LOCALFUNCTION__WRITE_ALL(FILE, SHARED_MAGIC, 4) &&
			LOCALFUNCTION__WRITE_ALL(FILE, NONCE, CRYPTO_NONCE) &&
			LOCALFUNCTION__WRITE_ALL(FILE, TAG, CRYPTO_TAG) &&
			LOCALFUNCTION__WRITE_ALL(FILE, SEALED, SIZE);
	else
		OK = LOCALFUNCTION__WRITE_ALL(FILE, PLAIN, SIZE);

	ERROR_CODE = GetLastError();
	CloseHandle(FILE);
	free(SEALED);

	if (OK)
	{
		OK = LOCALFUNCTION__FILE_SWAP(TEMP, PATH, 0);
		ERROR_CODE = GetLastError();
	}

	if (!OK)
		DeleteFileW(TEMP);

	SetLastError(ERROR_CODE);
	return (OK);
}

/*
 * READS ONE (free() IT; A ZERO IS AFTER IT). NULL: NOT THERE, OVER MAX, OR
 * NOT ENCRYPTED WITH THIS PROJECT'S KEY WHEN IT IS PROTECTED
 */
static unsigned char *
	LOCALFUNCTION__SHARED_READ(
		const WCHAR *PATH,
		const char *NAME,
		unsigned long long MAX,
		unsigned long long *SIZE
	)
{
	const DWORD		EXTRA = 4 + CRYPTO_NONCE + CRYPTO_TAG;
	unsigned char	HEAD[PROJECT_HEAD];
	unsigned char	KEY[CRYPTO_KEY];
	unsigned char	*RAW;
	unsigned char	*PLAIN;
	LARGE_INTEGER	BYTES;
	HANDLE			FILE;
	int				OK;

	*SIZE = 0;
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
		return (NULL);

	RAW = NULL;

	if (
		GetFileSizeEx(FILE, &BYTES) &&
		((unsigned long long)BYTES.QuadPart <= MAX + EXTRA)
	)
		RAW = (unsigned char *)malloc((size_t)BYTES.QuadPart + 1);

	OK = (RAW != NULL) && LOCALFUNCTION__READ_ALL(
		FILE,
		RAW,
		(unsigned long long)BYTES.QuadPart
	);
	CloseHandle(FILE);

	if (!OK)
	{
		free(RAW);
		return (NULL);
	}

	RAW[BYTES.QuadPart] = '\0';
	EnterCriticalSection(&G_PROJECT.LOCK);
	memcpy(HEAD, G_PROJECT.HEAD, PROJECT_HEAD);
	memcpy(KEY, G_PROJECT.KEY, CRYPTO_KEY);
	LeaveCriticalSection(&G_PROJECT.LOCK);

	if (!LOCALFUNCTION__IS_PROTECTED(HEAD))
	{
		CRYPTO_WIPE(KEY, sizeof(KEY));
		*SIZE = (unsigned long long)BYTES.QuadPart;
		return (RAW);
	}

	PLAIN = NULL;

	if (
		((unsigned long long)BYTES.QuadPart >= EXTRA) &&
		(memcmp(RAW, SHARED_MAGIC, 4) == 0)
	)
		PLAIN = (unsigned char *)malloc((size_t)BYTES.QuadPart - EXTRA + 1);

	OK = (PLAIN != NULL) && CRYPTO_OPEN(
		KEY,
		RAW + 4,
		(const unsigned char *)NAME,
		(ULONG)strlen(NAME),
		RAW + EXTRA,
		(ULONG)(BYTES.QuadPart - EXTRA),
		PLAIN,
		RAW + 4 + CRYPTO_NONCE
	);
	CRYPTO_WIPE(KEY, sizeof(KEY));
	free(RAW);

	if (!OK)
	{
		free(PLAIN);
		return (NULL);
	}

	*SIZE = (unsigned long long)BYTES.QuadPart - EXTRA;
	PLAIN[*SIZE] = '\0';
	return (PLAIN);
}

/*
 * A FILE A GUEST PUT IN: IT CAN NOT WRITE THE PROJECT, SO IT WAITS IN THE
 * SESSION FOLDER AS "<ID>.blob" UNTIL THE ONE WHO SAVES TAKES IT IN. NAME
 * NEEDS PROJECT_ID * 2 + 6 CHARACTERS. 0 = NOT AN ID.
 */
static int
	LOCALFUNCTION__BLOB_PATH(
		const char *ID_TEXT,
		char *NAME,
		WCHAR *PATH,
		size_t CAP
	)
{
	WCHAR	DIR[1100];
	int		AT;

	if ((ID_TEXT == NULL) || (strlen(ID_TEXT) != PROJECT_ID * 2))
		return (0);

	for (AT = 0; AT < PROJECT_ID * 2; AT++)
	{
		if (!isxdigit((unsigned char)ID_TEXT[AT]))
			return (0);

		NAME[AT] = ID_TEXT[AT];
	}

	strcpy(NAME + PROJECT_ID * 2, ".blob");

	if (!LOCALFUNCTION__SESSION_DIR_OF(DIR, 1100))
		return (0);

	if (_snwprintf(PATH, CAP, L"%ls\\%hs", DIR, NAME) < 0)
		return (0);

	PATH[CAP - 1] = L'\0';
	return (1);
}
/* *********************** [^] THE SESSION FOLDER [^] *********************** */

/* ****************************** [v] LOCK [v] ****************************** */
/* {"user","host","pid","time"} OF THIS PROGRAM, AS THE .lock FILE HOLDS IT */
static char *
	LOCALFUNCTION__LOCK_TEXT(void)
{
	WCHAR		USER[256];
	WCHAR		HOST[256];
	DWORD		SIZE;
	SYSTEMTIME	NOW;
	char		TIME[32];
	S_JSON		JSON;
	char		*TEXT;

	SIZE = 256;

	if (!GetUserNameW(USER, &SIZE))
		wcscpy(USER, L"?");

	SIZE = 256;

	if (!GetComputerNameW(HOST, &SIZE))
		wcscpy(HOST, L"?");

	GetLocalTime(&NOW);
	snprintf(
		TIME,
		sizeof(TIME),
		"%04u/%02u/%02u %02u:%02u",
		NOW.wYear,
		NOW.wMonth,
		NOW.wDay,
		NOW.wHour,
		NOW.wMinute
	);
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "user");
	JSON_WSTRING(&JSON, USER);
	JSON_KEY(&JSON, "host");
	JSON_WSTRING(&JSON, HOST);
	JSON_KEY(&JSON, "pid");
	JSON_INT(&JSON, (long long)GetCurrentProcessId());
	JSON_KEY(&JSON, "time");
	JSON_STRING(&JSON, TIME);
	JSON_OBJECT_END(&JSON);
	TEXT = _strdup(JSON_TEXT(&JSON));
	JSON_FREE(&JSON);
	return (TEXT);
}

/* THE .lock FILE'S TEXT (free() IT), OR NULL WHEN THERE IS NONE */
static char *
	LOCALFUNCTION__LOCK_READ(const WCHAR *LOCK)
{
	HANDLE	FILE;
	DWORD	SIZE;
	DWORD	DONE;
	char	*TEXT;

	FILE = CreateFileW(
		LOCK,
		GENERIC_READ,
		FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (FILE == INVALID_HANDLE_VALUE)
		return (NULL);

	SIZE = GetFileSize(FILE, NULL);

	if (SIZE > 4096)
		SIZE = 4096;

	TEXT = (char *)malloc(SIZE + 1);

	if ((TEXT != NULL) && ReadFile(FILE, TEXT, SIZE, &DONE, NULL))
		TEXT[DONE] = '\0';
	else if (TEXT != NULL)
		TEXT[0] = '\0';

	CloseHandle(FILE);
	return (TEXT);
}

/*
 * 1 = THE LOCK WAS LEFT BY THIS SAME PROGRAM, OR BY ONE ON THIS COMPUTER
 * THAT IS NOT RUNNING ANY MORE (IT CLOSED WITHOUT TIDYING UP)
 */
static int
	LOCALFUNCTION__LOCK_MINE_OR_STALE(const char *TEXT)
{
	wv_value	*LOCK;
	WCHAR		HOST[256];
	DWORD		SIZE;
	char		*MY_HOST;
	DWORD		PID;
	DWORD		CODE;
	HANDLE		PROCESS;
	int			RESULT;

	LOCK = wv_parse(TEXT);
	SIZE = 256;
	RESULT = 0;

	if ((LOCK == NULL) || !GetComputerNameW(HOST, &SIZE))
	{
		wv_free(LOCK);
		return (LOCK == NULL); /* A BROKEN LOCK FILE PROTECTS NOTHING */
	}

	MY_HOST = WIDE_TO_UTF8(HOST);
	PID = (DWORD)ARG_INT(LOCK, "pid", 0);

	if (
		(MY_HOST != NULL) &&
		(lstrcmpiA(TEXT_OR(ARG_STRING(LOCK, "host"), ""), MY_HOST) == 0)
	)
	{
		if (PID == GetCurrentProcessId())
			RESULT = 1;
		else
		{
			PROCESS = OpenProcess(
				PROCESS_QUERY_LIMITED_INFORMATION,
				FALSE,
				PID
			);

			if (PROCESS == NULL)
				RESULT = 1;
			else
			{
				CODE = 0;

				if (
					!GetExitCodeProcess(PROCESS, &CODE) ||
					(CODE != STILL_ACTIVE)
				)
					RESULT = 1;

				CloseHandle(PROCESS);
			}
		}
	}

	free(MY_HOST);
	wv_free(LOCK);
	return (RESULT);
}

/*
 * TAKES THE .lock FILE. 1 = OURS NOW. 0 = SOMEONE ELSE HAS IT: *HOLDER IS
 * THEIR LOCK TEXT (free() IT). TAKEOVER 1 TAKES IT ANYWAY.
 */
static int
	LOCALFUNCTION__LOCK_TAKE(const WCHAR *PATH, int TAKEOVER, char **HOLDER)
{
	WCHAR	*LOCK;
	char	*MINE;
	char	*THEIRS;
	HANDLE	FILE;
	DWORD	DONE;
	int		OK;

	*HOLDER = NULL;
	LOCK = LOCALFUNCTION__PATH_PLUS(PATH, L".lock");
	MINE = LOCALFUNCTION__LOCK_TEXT();

	if ((LOCK == NULL) || (MINE == NULL))
	{
		free(LOCK);
		free(MINE);
		return (0);
	}

	THEIRS = LOCALFUNCTION__LOCK_READ(LOCK);

	if (
		(THEIRS != NULL) &&
		!TAKEOVER &&
		!LOCALFUNCTION__LOCK_MINE_OR_STALE(THEIRS)
	)
	{
		*HOLDER = THEIRS;
		free(LOCK);
		free(MINE);
		return (0);
	}

	free(THEIRS);
	FILE = CreateFileW(
		LOCK,
		GENERIC_WRITE,
		FILE_SHARE_READ,
		NULL,
		CREATE_ALWAYS,
		FILE_ATTRIBUTE_HIDDEN,
		NULL
	);
	OK = (FILE != INVALID_HANDLE_VALUE);

	if (OK)
	{
		OK = WriteFile(FILE, MINE, (DWORD)strlen(MINE), &DONE, NULL);
		CloseHandle(FILE);
	}

	free(LOCK);
	free(MINE);
	return (OK);
}

/* DELETES THE .lock FILE WHEN IT IS STILL OURS (NOT TAKEN OVER SINCE) */
static void
	LOCALFUNCTION__LOCK_FREE(const WCHAR *PATH)
{
	WCHAR	*LOCK;
	char	*THEIRS;
	char	PID[32];

	LOCK = LOCALFUNCTION__PATH_PLUS(PATH, L".lock");

	if (LOCK == NULL)
		return ;

	THEIRS = LOCALFUNCTION__LOCK_READ(LOCK);
	snprintf(PID, sizeof(PID), "\"pid\":%lu,", GetCurrentProcessId());

	if (
		(THEIRS != NULL) &&
		(strstr(THEIRS, PID) != NULL) &&
		LOCALFUNCTION__LOCK_MINE_OR_STALE(THEIRS)
	)
		DeleteFileW(LOCK);

	free(THEIRS);
	free(LOCK);
}
/* ****************************** [^] LOCK [^] ****************************** */


/* ***************************** [v] BACKUPS [v] **************************** */
/*
 * .bak9 -> .bak10, ... .bak1 -> .bak2, THEN THE SAVED FILE'S PICTURE, HEAD
 * AND DATA (NOT ITS FILES: THEY STAY IN THE PROJECT) -> .bak1. A BACKUP IS A
 * PROJECT FILE OF ITS OWN, WITH THE SAME WAYS IN. THEY ARE IN
 * %TEMP%\QUANTUM_PLAN\; OLD ONES NEXT TO THE PROJECT ARE MOVED THERE FIRST.
 */
static void
	LOCALFUNCTION__BACKUP(
		const WCHAR *PATH,
		HANDLE SOURCE,
		const S_INDEX *INDEX
	)
{
	static WCHAR	LOOKED[1024];
	const S_SECTION	*DATA;
	WCHAR			*FROM;
	WCHAR			*TO;
	unsigned char	*BUFFER;
	HANDLE			FILE;
	DWORD			AT;
	int				OK;

	/*
	 * ONCE FOR A PROJECT: NOBODY PUTS NEW ONES THERE, AND ON A SHARE EVERY LOOK
	 * IS A QUESTION TO THE SERVER.
	 */
	for (
		AT = 1;
		(AT <= PROJECT_BACKUPS) && (lstrcmpiW(LOOKED, PATH) != 0);
		AT++
	)
	{
		FROM = LOCALFUNCTION__BACKUP_OLD(PATH, AT);
		TO = LOCALFUNCTION__BACKUP_PATH(PATH, AT);

		/* ANOTHER DRIVE (THE SHARE): COPIED, THEN THE OLD ONE IS GONE */
		if (
			(FROM != NULL) &&
			(TO != NULL) &&
			(GetFileAttributesW(FROM) != INVALID_FILE_ATTRIBUTES) &&
			MoveFileExW(
				FROM,
				TO,
				MOVEFILE_REPLACE_EXISTING | MOVEFILE_COPY_ALLOWED
			)
		)
			SetFileAttributesW(TO, FILE_ATTRIBUTE_NORMAL);

		free(FROM);
		free(TO);
	}

	lstrcpynW(LOOKED, PATH, 1024);

	for (AT = PROJECT_BACKUPS; AT > 1; AT--)
	{
		FROM = LOCALFUNCTION__BACKUP_PATH(PATH, AT - 1);
		TO = LOCALFUNCTION__BACKUP_PATH(PATH, AT);

		if ((FROM != NULL) && (TO != NULL))
			MoveFileExW(FROM, TO, MOVEFILE_REPLACE_EXISTING);

		free(FROM);
		free(TO);
	}

	DATA = LOCALFUNCTION__DATA_OF(SOURCE, INDEX);
	TO = LOCALFUNCTION__BACKUP_PATH(PATH, 1);
	BUFFER = (unsigned char *)malloc(PROJECT_COPY_CHUNK);

	if ((DATA == NULL) || (TO == NULL) || (BUFFER == NULL))
	{
		free(TO);
		free(BUFFER);
		return ;
	}

	FILE = CreateFileW(
		TO,
		GENERIC_WRITE,
		0,
		NULL,
		CREATE_ALWAYS,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (FILE != INVALID_HANDLE_VALUE)
	{
		/* THE PICTURE, THE HEAD AND THE SLOTS */
		OK = LOCALFUNCTION__RANGE_COPY(
			SOURCE,
			FILE,
			0,
			INDEX->FRONT,
			BUFFER
		) &&
			LOCALFUNCTION__SECTION_COPY(SOURCE, FILE, DATA, BUFFER) &&
			LOCALFUNCTION__IEND_WRITE(FILE);
		CloseHandle(FILE);

		if (!OK)
			DeleteFileW(TO);
	}

	free(TO);
	free(BUFFER);
}
/* ***************************** [^] BACKUPS [^] **************************** */


/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                  THE COMMANDS OF THE PAGE                |  \\//  */
/*   \/   #==========================================================#   \/   */
static void
	PROJECT_INIT(void)
{
	memset(&G_PROJECT, 0, sizeof(G_PROJECT));
	InitializeCriticalSection(&G_PROJECT.LOCK);
}

/*
 * A NEW PROJECT HAS NO NAME YET, BUT PHOTOS AND FILES ALREADY GO INTO IT: IT IS
 * A FILE IN THE USER'S OWN %TEMP%\QUANTUM_PLAN_NEW UNTIL ITS FIRST SAVE
 * (project.place), AND IS DELETED WHEN IT IS CLOSED WITHOUT ONE. ONES LEFT BY
 * A CRASH GO AFTER A DAY. 1 = PATH IS A NEW NAME THERE.
 */
static int
	LOCALFUNCTION__UNTITLED_PATH(WCHAR *PATH, size_t CAP)
{
	unsigned char		ID[PROJECT_ID];
	char				ID_TEXT[PROJECT_ID * 2 + 1];
	WCHAR				DIR[MAX_PATH + 32];
	WCHAR				OLD[MAX_PATH * 2 + 40];
	WIN32_FIND_DATAW	FOUND;
	HANDLE				FIND;
	FILETIME			NOW;
	DWORD				LENGTH;

	LENGTH = GetTempPathW(MAX_PATH + 1, DIR);

	if ((LENGTH == 0) || (LENGTH > MAX_PATH))
		return (0);

	wcscat(DIR, L"QUANTUM_PLAN_NEW");
	CreateDirectoryW(DIR, NULL);
	_snwprintf(OLD, MAX_PATH * 2 + 40, L"%ls\\*.qplan.png*", DIR);
	FIND = FindFirstFileW(OLD, &FOUND);

	if (FIND != INVALID_HANDLE_VALUE)
	{
		GetSystemTimeAsFileTime(&NOW);

		do
		{
			ULARGE_INTEGER	A;
			ULARGE_INTEGER	B;

			A.LowPart = NOW.dwLowDateTime;
			A.HighPart = NOW.dwHighDateTime;
			B.LowPart = FOUND.ftLastWriteTime.dwLowDateTime;
			B.HighPart = FOUND.ftLastWriteTime.dwHighDateTime;

			/* 100 NS STEPS: A DAY. ONE STILL OPEN HAS ITS .lock, WHICH STAYS */
			if (A.QuadPart > B.QuadPart + 864000000000ULL)
			{
				WCHAR	LOCK[MAX_PATH * 2 + 48];
				char	*THEIRS;

				_snwprintf(
					OLD,
					MAX_PATH * 2 + 40,
					L"%ls\\%ls",
					DIR,
					FOUND.cFileName
				);
				_snwprintf(LOCK, MAX_PATH * 2 + 48, L"%ls.lock", OLD);

				THEIRS = LOCALFUNCTION__LOCK_READ(LOCK);

				if (
					(THEIRS == NULL) ||
					LOCALFUNCTION__LOCK_MINE_OR_STALE(THEIRS)
				)
				{
					DeleteFileW(LOCK);
					DeleteFileW(OLD);
				}

				free(THEIRS);
			}
		}
		while (FindNextFileW(FIND, &FOUND));

		FindClose(FIND);
	}

	if (!CRYPTO_RANDOM(ID, PROJECT_ID))
		return (0);

	LOCALFUNCTION__ID_TEXT(ID, ID_TEXT);
	return (_snwprintf(PATH, CAP, L"%ls\\%hs.qplan.png", DIR, ID_TEXT) > 0);
}

/* THE FILE THAT WAS READ IN PIECES. THE CALLER HOLDS G_PROJECT.LOCK */
static void
	LOCALFUNCTION__PART_FORGET(void)
{
	if (G_PROJECT_PART.PLAIN != NULL)
		CRYPTO_WIPE(G_PROJECT_PART.PLAIN, (size_t)G_PROJECT_PART.SIZE);

	free(G_PROJECT_PART.PLAIN);
	G_PROJECT_PART.PLAIN = NULL;
	G_PROJECT_PART.SIZE = 0;
	G_PROJECT_PART.ID[0] = '\0';
}

/* FORGETS THE KEY AND GIVES THE LOCK BACK. THE CALLER HOLDS G_PROJECT.LOCK */
static void
	LOCALFUNCTION__FORGET(void)
{
	if (G_PROJECT.OPEN && G_PROJECT.LOCKED)
		LOCALFUNCTION__LOCK_FREE(G_PROJECT.PATH);

	if (G_PROJECT.OPEN && G_PROJECT.UNTITLED)
		DeleteFileW(G_PROJECT.PATH);

	G_PROJECT.UNTITLED = 0;
	free(G_PROJECT.KNOWN);
	G_PROJECT.KNOWN = NULL;
	G_PROJECT.KNOWN_COUNT = 0;

	LOCALFUNCTION__PART_FORGET();
	CRYPTO_WIPE(G_PROJECT.KEY, sizeof(G_PROJECT.KEY));
	CRYPTO_WIPE(G_PROJECT.SLOTS, sizeof(G_PROJECT.SLOTS));
	G_PROJECT.SLOT_COUNT = 0;
	G_PROJECT.OPEN = 0;
	G_PROJECT.READONLY = 0;
	G_PROJECT.GUEST = 0;
	G_PROJECT.LOCKED = 0;
	G_PROJECT.UNLOCKED_BY = NULL;
	G_PROJECT.PATH[0] = L'\0';
}

/* {open, path, readonly, guest, locked, untitled, protected, unlocked_by} */
static void
	LOCALFUNCTION__STATE(S_JSON *JSON)
{
	JSON_OBJECT_BEGIN(JSON);
	JSON_KEY(JSON, "open");
	JSON_BOOL(JSON, G_PROJECT.OPEN);
	JSON_KEY(JSON, "path");

	if (G_PROJECT.OPEN)
		JSON_WSTRING(JSON, G_PROJECT.PATH);
	else
		JSON_NULL(JSON);

	JSON_KEY(JSON, "readonly");
	JSON_BOOL(JSON, G_PROJECT.READONLY && !G_PROJECT.GUEST);
	JSON_KEY(JSON, "guest");
	JSON_BOOL(JSON, G_PROJECT.GUEST);
	JSON_KEY(JSON, "locked");
	JSON_BOOL(JSON, G_PROJECT.LOCKED);
	JSON_KEY(JSON, "untitled");
	JSON_BOOL(JSON, G_PROJECT.UNTITLED);
	JSON_KEY(JSON, "protected");
	JSON_BOOL(
		JSON,
		G_PROJECT.OPEN && LOCALFUNCTION__IS_PROTECTED(G_PROJECT.HEAD)
	);
	JSON_KEY(JSON, "unlocked_by");
	JSON_STRING(JSON, TEXT_OR(G_PROJECT.UNLOCKED_BY, ""));
	JSON_OBJECT_END(JSON);
}

/* THE WAY THE OPEN PROJECT IS WRITTEN NOW */
static void
	LOCALFUNCTION__HOW_NOW(S_WRITE *HOW)
{
	memset(HOW, 0, sizeof(*HOW));
	HOW->HEAD = G_PROJECT.HEAD;
	HOW->KEY = G_PROJECT.KEY;
	HOW->SLOTS = G_PROJECT.SLOTS;
	HOW->SLOT_COUNT = G_PROJECT.SLOT_COUNT;
}

/*
 * project.create {path, doc, preview}: A NEW FILE, NOT PROTECTED, OPEN.
 * {untitled: true} INSTEAD OF A PATH: IT HAS NO PLACE YET (project.place)
 */
static char *
	PROJECT_CREATE(wv_value *ARGS)
{
	const char	*DOC;
	WCHAR		*PATH;
	char		*HOLDER;
	int			UNTITLED;
	S_WRITE		HOW;
	S_JSON		JSON;

	UNTITLED = wv_bool(wv_get(ARGS, "untitled"));

	if (UNTITLED)
	{
		PATH = (WCHAR *)malloc(1000 * sizeof(WCHAR));

		if ((PATH != NULL) && !LOCALFUNCTION__UNTITLED_PATH(PATH, 1000))
		{
			free(PATH);
			return (ANSWER_FAIL_WINDOWS("write", "Create", GetLastError()));
		}
	}
	else
		PATH = ARG_WIDE(ARGS, "path");

	DOC = ARG_STRING(ARGS, "doc");

	if ((PATH == NULL) || (wcslen(PATH) >= 1000) || (DOC == NULL))
	{
		free(PATH);
		return (ANSWER_FAIL("args", "A path and the data are needed"));
	}

	EnterCriticalSection(&G_PROJECT.LOCK);
	LOCALFUNCTION__FORGET();
	memcpy(G_PROJECT.HEAD, G_PROJECT_MAGIC, 8);
	LOCALFUNCTION__PUT32(G_PROJECT.HEAD + 8, PROJECT_VERSION);
	LOCALFUNCTION__PUT32(G_PROJECT.HEAD + 12, 0);

	if (!CRYPTO_RANDOM(G_PROJECT.HEAD + 16, PROJECT_ID))
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		free(PATH);
		return (ANSWER_FAIL("crypto", "Windows' cryptography did not work"));
	}

	LOCALFUNCTION__HOW_NOW(&HOW);

	if (
		!LOCALFUNCTION__WRITE_FILE(
			PATH,
			&HOW,
			DOC,
			ARG_STRING(ARGS, "preview"),
			NULL,
			NULL,
			NULL
		)
	)
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		free(PATH);
		return (ANSWER_FAIL_WINDOWS("write", "Create", GetLastError()));
	}

	wcscpy(G_PROJECT.PATH, PATH);
	G_PROJECT.OPEN = 1;
	G_PROJECT.UNLOCKED_BY = "plain";
	G_PROJECT.LOCKED = LOCALFUNCTION__LOCK_TAKE(PATH, 1, &HOLDER);
	G_PROJECT.UNTITLED = UNTITLED;
	free(HOLDER);
	JSON_INIT(&JSON);
	LOCALFUNCTION__STATE(&JSON);
	LeaveCriticalSection(&G_PROJECT.LOCK);
	free(PATH);
	return (ANSWER_OK_JSON(&JSON));
}

/* {ok: false, code: "locked", error, holder}: SOMEONE ELSE HAS IT OPEN */
static char *
	LOCALFUNCTION__ANSWER_LOCKED(const char *HOLDER)
{
	char	*ANSWER;
	S_JSON	JSON;

	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "ok");
	JSON_BOOL(&JSON, 0);
	JSON_KEY(&JSON, "code");
	JSON_STRING(&JSON, "locked");
	JSON_KEY(&JSON, "error");
	JSON_STRING(&JSON, "Someone else has this project open");
	JSON_KEY(&JSON, "holder");
	JSON_RAW(&JSON, TEXT_OR(HOLDER, "null"));
	JSON_OBJECT_END(&JSON);
	ANSWER = _strdup(JSON_TEXT(&JSON));
	JSON_FREE(&JSON);
	return (ANSWER);
}

/*
 * project.open {path, password, recovery, mode}: MODE "normal", "readonly"
 * (NO LOCK, NO SAVING), "guest" (NO LOCK EITHER: IT EDITS WITH THE ONE WHO
 * HAS IT, WHO SAVES) OR "takeover" (TAKES SOMEONE ELSE'S LOCK). A
 * PROTECTED PROJECT OPENS WITH A USB KEY PLUGGED IN, THE PASSWORD OR THE
 * RECOVERY CODE. ANSWERS {state, doc}, OR code "protected" (NOTHING THAT
 * OPENS IT WAS GIVEN), "password" (WHAT WAS GIVEN IS WRONG) OR "locked"
 * WITH THE HOLDER IN "holder".
 */
static char *
	PROJECT_OPEN(wv_value *ARGS)
{
	const char		*PASSWORD;
	const char		*RECOVERY;
	const char		*MODE;
	const char		*BY;
	const S_SECTION	*DATA;
	WCHAR			*PATH;
	HANDLE			FILE;
	S_INDEX			INDEX;
	unsigned char	KEY[CRYPTO_KEY];
	unsigned char	*DOC;
	char			*HOLDER;
	char			*ANSWER;
	int				READONLY;
	int				OPENED;
	S_JSON			JSON;

	PATH = ARG_WIDE(ARGS, "path");
	PASSWORD = ARG_STRING(ARGS, "password");
	RECOVERY = ARG_STRING(ARGS, "recovery");
	MODE = TEXT_OR(ARG_STRING(ARGS, "mode"), "normal");
	READONLY = (strcmp(MODE, "readonly") == 0) || (strcmp(MODE, "guest") == 0);

	if ((PATH == NULL) || (wcslen(PATH) >= 1000))
	{
		free(PATH);
		return (ANSWER_FAIL("args", "Which file?"));
	}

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
	{
		ANSWER = ANSWER_FAIL_WINDOWS("read", "Open", GetLastError());
		free(PATH);
		return (ANSWER);
	}

	if (
		!LOCALFUNCTION__INDEX(FILE, &INDEX) ||
		((DATA = LOCALFUNCTION__DATA_OF(FILE, &INDEX)) == NULL)
	)
	{
		free(INDEX.LIST);
		CloseHandle(FILE);
		free(PATH);
		return (ANSWER_FAIL("format", "This is not a Quantum Plan project, "
			"or the file is damaged"));
	}

	memset(KEY, 0, sizeof(KEY));
	BY = "plain";
	OPENED = !LOCALFUNCTION__IS_PROTECTED(INDEX.HEAD) ||
		LOCALFUNCTION__UNLOCK(
			INDEX.HEAD,
			INDEX.SLOTS,
			INDEX.SLOT_COUNT,
			PASSWORD,
			RECOVERY,
			KEY,
			&BY
		);
	DOC = NULL;

	if (OPENED)
		DOC = LOCALFUNCTION__SECTION_OPEN(FILE, INDEX.HEAD, KEY, DATA);

	CloseHandle(FILE);
	free(INDEX.LIST);

	if (DOC == NULL)
	{
		CRYPTO_WIPE(KEY, sizeof(KEY));
		CRYPTO_WIPE(INDEX.SLOTS, sizeof(INDEX.SLOTS));
		free(PATH);

		if (OPENED)
			return (ANSWER_FAIL("format", "The project's data is damaged"));

		if (
			(TEXT_OR(PASSWORD, "")[0] == '\0') &&
			(TEXT_OR(RECOVERY, "")[0] == '\0')
		)
			return (ANSWER_FAIL("protected", "The project is protected"));

		return (ANSWER_FAIL("password", "Wrong password"));
	}

	EnterCriticalSection(&G_PROJECT.LOCK);
	LOCALFUNCTION__FORGET();
	HOLDER = NULL;

	if (
		!READONLY &&
		!LOCALFUNCTION__LOCK_TAKE(
			PATH,
			strcmp(MODE, "takeover") == 0,
			&HOLDER
		)
	)
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		CRYPTO_WIPE(KEY, sizeof(KEY));
		CRYPTO_WIPE(INDEX.SLOTS, sizeof(INDEX.SLOTS));
		CRYPTO_WIPE(DOC, strlen((char *)DOC));
		free(DOC);
		free(PATH);
		ANSWER = LOCALFUNCTION__ANSWER_LOCKED(HOLDER);
		free(HOLDER);
		return (ANSWER);
	}

	wcscpy(G_PROJECT.PATH, PATH);
	memcpy(G_PROJECT.HEAD, INDEX.HEAD, PROJECT_HEAD);
	memcpy(G_PROJECT.KEY, KEY, CRYPTO_KEY);
	memcpy(G_PROJECT.SLOTS, INDEX.SLOTS, sizeof(G_PROJECT.SLOTS));
	G_PROJECT.SLOT_COUNT = INDEX.SLOT_COUNT;
	CRYPTO_WIPE(KEY, sizeof(KEY));
	CRYPTO_WIPE(INDEX.SLOTS, sizeof(INDEX.SLOTS));
	G_PROJECT.OPEN = 1;
	G_PROJECT.READONLY = READONLY;
	G_PROJECT.GUEST = (strcmp(MODE, "guest") == 0);
	G_PROJECT.LOCKED = !READONLY;
	G_PROJECT.UNLOCKED_BY = BY;
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "state");
	LOCALFUNCTION__STATE(&JSON);
	JSON_KEY(&JSON, "doc");
	JSON_STRING(&JSON, (const char *)DOC);
	JSON_OBJECT_END(&JSON);
	LeaveCriticalSection(&G_PROJECT.LOCK);
	CRYPTO_WIPE(DOC, strlen((char *)DOC));
	free(DOC);
	free(PATH);
	return (ANSWER_OK_JSON(&JSON));
}

/* 1 = THE .lock FILE IS OURS, OR GONE. THE CALLER HOLDS G_PROJECT.LOCK */
static int
	LOCALFUNCTION__LOCK_STILL_OURS(void)
{
	WCHAR		*LOCK;
	char		*THEIRS;
	char		*MINE;
	wv_value	*A;
	wv_value	*B;
	int			OK;

	LOCK = LOCALFUNCTION__PATH_PLUS(G_PROJECT.PATH, L".lock");

	if (LOCK == NULL)
		return (1);

	THEIRS = LOCALFUNCTION__LOCK_READ(LOCK);
	free(LOCK);

	if (THEIRS == NULL)
		return (1);

	MINE = LOCALFUNCTION__LOCK_TEXT();
	A = wv_parse(THEIRS);
	B = wv_parse(MINE);
	OK = (A == NULL) || (B == NULL) || (
		(ARG_INT(A, "pid", 0) == ARG_INT(B, "pid", 1)) &&
		(
			lstrcmpiA(
				TEXT_OR(ARG_STRING(A, "host"), ""),
				TEXT_OR(ARG_STRING(B, "host"), "?")
			) == 0
		)
	);
	wv_free(A);
	wv_free(B);
	free(THEIRS);
	free(MINE);
	return (OK);
}

/*
 * 1 = THE FILE SHOWS THE PICTURE A NEW ONE WOULD HAVE. waits: IT IS ONLY A
 * SMALL MAP, WHICH IS RENEWED WITH THE NEXT WHOLE SAVE.
 */
static int
	LOCALFUNCTION__SAME_PICTURE(
		HANDLE FILE,
		const S_INDEX *INDEX,
		wv_value *ARGS
	)
{
	unsigned char	*PICTURE;
	unsigned char	*NOW;
	const char		*PREVIEW;
	DWORD			SIZE;
	int				SAME;

	if (wv_bool(wv_get(ARGS, "waits")))
		return (1);

	PREVIEW = ARG_STRING(ARGS, "preview");
	PICTURE = LOCALFUNCTION__PREVIEW(PREVIEW, &SIZE);

	if ((PICTURE == NULL) && (PREVIEW != NULL))
		PICTURE = LOCALFUNCTION__PREVIEW(NULL, &SIZE);

	NOW = NULL;

	if ((PICTURE != NULL) && (INDEX->START == SIZE))
		NOW = (unsigned char *)malloc((size_t)SIZE + 1);

	SAME = (NOW != NULL) &&
		LOCALFUNCTION__SEEK(FILE, 0) &&
		LOCALFUNCTION__READ_ALL(FILE, NOW, SIZE) &&
		(memcmp(PICTURE, NOW, SIZE) == 0);
	free(PICTURE);
	free(NOW);
	return (SAME);
}

/*
 * 1 = ITS FILES ARE HEAVY ENOUGH TO LEAVE THEM WHERE THEY ARE, AND THERE IS NOT
 * MUCH IN IT THAT IS NOT USED ANY MORE (OLD DATA, FILES THE DOC DOES NOT NAME).
 * TWO DATA SECTIONS (THE LAST SAVE WAS CUT OFF): 0, A WHOLE SAVE TIDIES IT.
 */
static int
	LOCALFUNCTION__STAYS(const S_INDEX *INDEX, wv_value *KEEP)
{
	unsigned long long	LIVE;
	unsigned long long	WASTE;
	DWORD				DATAS;
	DWORD				AT;

	LIVE = 0;
	WASTE = INDEX->DEAD;
	DATAS = 0;

	for (AT = 0; AT < INDEX->COUNT; AT++)
	{
		if (
			(INDEX->LIST[AT].KIND == PROJECT_KIND_FILE) &&
			LOCALFUNCTION__KEPT(KEEP, INDEX->LIST[AT].ID)
		)
			LIVE += INDEX->LIST[AT].SIZE;
		else
			WASTE += INDEX->LIST[AT].SIZE;

		DATAS += (INDEX->LIST[AT].KIND == PROJECT_KIND_DATA);
	}

	return (
		(DATAS == 1) &&
		(LIVE >= PROJECT_HEAVY) &&
		((WASTE <= PROJECT_WASTE) || (WASTE <= LIVE / 4))
	);
}

/*
 * CROSSES A SECTION OUT: ITS CHUNK'S TYPE BECOMES "qpNo", WHICH NOTHING READS,
 * WITH THE CRC THAT GOES WITH IT (THE FILE STAYS A GOOD PNG). THE TYPE LAST:
 * CUT OFF IN BETWEEN, THERE ARE TWO DATA SECTIONS, AND THE NEXT SAVE IS A WHOLE
 * ONE.
 */
static int
	LOCALFUNCTION__SECTION_CROSS_OUT(HANDLE FILE, const S_SECTION *SECTION)
{
	const unsigned long long	SIZE = PROJECT_SECTION + SECTION->SIZE;
	unsigned char				BYTES[4];
	DWORD						CRC;

	if (
		!LOCALFUNCTION__SEEK(FILE, SECTION->CHUNK + 8 + SIZE) ||
		!LOCALFUNCTION__READ_ALL(FILE, BYTES, 4)
	)
		return (0);

	CRC = LOCALFUNCTION__CRC_RETYPE(
		LOCALFUNCTION__GET32_BE(BYTES),
		"qpSc",
		"qpNo",
		SIZE
	);
	LOCALFUNCTION__PUT32_BE(BYTES, CRC);
	return (
		LOCALFUNCTION__SEEK(FILE, SECTION->CHUNK + 8 + SIZE) &&
		LOCALFUNCTION__WRITE_ALL(FILE, BYTES, 4) &&
		LOCALFUNCTION__SEEK(FILE, SECTION->CHUNK + 4) &&
		LOCALFUNCTION__WRITE_ALL(
			FILE, (const unsigned char *)"qpNo", 4
		)
	);
}

/*
 * SAVES ONLY THE DATA OF A PROJECT WITH MUCH IN IT (A DRIVER OF 200 MB): A
 * WHOLE NEW FILE WOULD SEND ALL OF IT THROUGH THE NETWORK TWICE, EACH SAVE.
 *
 * THE NEW DATA GOES WHERE "IEND" WAS. ONLY WHEN IT IS ON THE DISK IS THE OLD
 * DATA CROSSED OUT, SO WHATEVER IS CUT OFF IN BETWEEN, ONE OF THEM IS WHOLE
 * (LOCALFUNCTION__DATA_OF PICKS IT). THE CALLER HOLDS G_PROJECT.LOCK.
 * 1 = SAVED, 0 = NOT THIS WAY: A WHOLE SAVE THEN.
 */
static int
	LOCALFUNCTION__SAVE_HERE(wv_value *ARGS, const S_WRITE *HOW, int BACKUPS)
{
	unsigned char	ZERO[PROJECT_ID];
	const char		*DOC;
	HANDLE			FILE;
	S_INDEX			INDEX;
	DWORD			AT;
	int				OK;

	if ((HOW->OLD_HEAD != NULL) || G_PROJECT.UNTITLED)
		return (0);

	FILE = CreateFileW(
		G_PROJECT.PATH,
		GENERIC_READ | GENERIC_WRITE,
		FILE_SHARE_READ,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (FILE == INVALID_HANDLE_VALUE)
		return (0);

	DOC = ARG_STRING(ARGS, "doc");
	memset(ZERO, 0, sizeof(ZERO));

	if (
		!LOCALFUNCTION__INDEX(FILE, &INDEX) ||
		(memcmp(INDEX.HEAD, HOW->HEAD, PROJECT_HEAD) != 0) ||
		(
			LOCALFUNCTION__IS_PROTECTED(HOW->HEAD) &&
			(
				(INDEX.SLOT_COUNT != HOW->SLOT_COUNT) ||
				(memcmp(
					INDEX.SLOTS, HOW->SLOTS, HOW->SLOT_COUNT * PROJECT_SLOT
				) != 0)
			)
		) ||
		!LOCALFUNCTION__STAYS(&INDEX, wv_get(ARGS, "files")) ||
		!LOCALFUNCTION__SAME_PICTURE(FILE, &INDEX, ARGS)
	)
	{
		CloseHandle(FILE);
		free(INDEX.LIST);
		return (0);
	}

	OK = LOCALFUNCTION__SEEK(FILE, INDEX.END) &&
		LOCALFUNCTION__SECTION_WRITE(
			FILE,
			HOW->HEAD,
			HOW->KEY,
			PROJECT_KIND_DATA,
			ZERO,
			(const unsigned char *)DOC,
			strlen(DOC)
		) &&
		LOCALFUNCTION__IEND_WRITE(FILE) &&
		SetEndOfFile(FILE) &&
		FlushFileBuffers(FILE);

	if (OK)
	{
		if (BACKUPS)
			LOCALFUNCTION__BACKUP(G_PROJECT.PATH, FILE, &INDEX);

		for (AT = 0; AT < INDEX.COUNT; AT++)
			if (INDEX.LIST[AT].KIND == PROJECT_KIND_DATA)
				LOCALFUNCTION__SECTION_CROSS_OUT(FILE, &INDEX.LIST[AT]);

		FlushFileBuffers(FILE);
	}
	else if (
		LOCALFUNCTION__SEEK(FILE, INDEX.END) &&
		LOCALFUNCTION__IEND_WRITE(FILE)
	)
		SetEndOfFile(FILE); /* NO ROOM LEFT: IT ENDS WHERE IT DID */

	CloseHandle(FILE);
	free(INDEX.LIST);
	return (OK);
}

/*
 * SAVES {doc, files, preview, waits} WRITTEN THE WAY HOW SAYS. A PROJECT WITH
 * HEAVY FILES: ONLY ITS DATA (LOCALFUNCTION__SAVE_HERE). ELSE A NEW FILE NEXT
 * TO IT, THEN THE OLD DATA AS .bak1 (NOT WHEN BACKUPS IS 0) AND THEN THE NEW
 * FILE IN ITS PLACE. THE CALLER HOLDS G_PROJECT.LOCK. NULL = DONE, ELSE
 * THE ANSWER TO GIVE.
 */
static char *
	LOCALFUNCTION__SAVE(wv_value *ARGS, const S_WRITE *HOW, int BACKUPS)
{
	const char	*DOC;
	WCHAR		*TEMP;
	HANDLE		SOURCE;
	S_INDEX		INDEX;
	DWORD		ERROR_CODE;
	char		*ANSWER;

	DOC = ARG_STRING(ARGS, "doc");

	if (DOC == NULL)
		return (ANSWER_FAIL("args", "Nothing to save"));

	if (!G_PROJECT.OPEN || G_PROJECT.READONLY)
		return (ANSWER_FAIL("readonly", "This project is open read-only"));

	/* SOMEONE ELSE TOOK THE LOCK SINCE: THEIR SAVE MUST NOT BE WRITTEN OVER */
	if (!LOCALFUNCTION__LOCK_STILL_OURS())
		return (ANSWER_FAIL("lock_lost", "Someone else saves this now"));

	if (LOCALFUNCTION__SAVE_HERE(ARGS, HOW, BACKUPS))
		return (NULL);

	TEMP = LOCALFUNCTION__PATH_PLUS(G_PROJECT.PATH, L".saving");
	SOURCE = CreateFileW(
		G_PROJECT.PATH,
		GENERIC_READ,
		FILE_SHARE_READ,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);
	memset(&INDEX, 0, sizeof(INDEX));

	if (
		(TEMP == NULL) ||
		(SOURCE == INVALID_HANDLE_VALUE) ||
		!LOCALFUNCTION__INDEX(SOURCE, &INDEX) ||
		(memcmp(INDEX.HEAD, G_PROJECT.HEAD, PROJECT_HEAD) != 0) ||
		!LOCALFUNCTION__WRITE_FILE(
			TEMP,
			HOW,
			DOC,
			ARG_STRING(ARGS, "preview"),
			SOURCE,
			&INDEX,
			wv_get(ARGS, "files")
		)
	)
	{
		ERROR_CODE = GetLastError();

		if (SOURCE != INVALID_HANDLE_VALUE)
			CloseHandle(SOURCE);

		free(INDEX.LIST);
		free(TEMP);
		return (ANSWER_FAIL_WINDOWS("write", "Save", ERROR_CODE));
	}

	if (BACKUPS)
		LOCALFUNCTION__BACKUP(G_PROJECT.PATH, SOURCE, &INDEX);

	CloseHandle(SOURCE);
	free(INDEX.LIST);

	if (
		!LOCALFUNCTION__FILE_SWAP(
			TEMP,
			G_PROJECT.PATH,
			MOVEFILE_WRITE_THROUGH
		)
	)
	{
		ANSWER = ANSWER_FAIL_WINDOWS("write", "Save", GetLastError());
		DeleteFileW(TEMP);
		free(TEMP);
		return (ANSWER);
	}

	free(TEMP);
	return (NULL);
}

/*
 * project.save {doc, files, preview, waits}: FILES IS THE LIST OF FILE IDS THE
 * DOC STILL USES; THE OTHERS ARE DROPPED (FROM A HEAVY PROJECT ONCE THERE IS
 * MUCH TO DROP). PREVIEW IS A PNG (BASE64) FOR THE FILE'S PICTURE; WITHOUT IT
 * THE APP'S ICON. WAITS: THAT PICTURE ALONE IS NO REASON TO WRITE IT ALL AGAIN.
 */
static char *
	PROJECT_SAVE(wv_value *ARGS)
{
	char	*ANSWER;
	S_WRITE	HOW;
	S_JSON	JSON;

	EnterCriticalSection(&G_PROJECT.LOCK);
	LOCALFUNCTION__HOW_NOW(&HOW);
	ANSWER = LOCALFUNCTION__SAVE(ARGS, &HOW, !G_PROJECT.UNTITLED);

	if (ANSWER != NULL)
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		return (ANSWER);
	}

	JSON_INIT(&JSON);
	LOCALFUNCTION__STATE(&JSON);
	LeaveCriticalSection(&G_PROJECT.LOCK);
	return (ANSWER_OK_JSON(&JSON));
}

/*
 * project.place {path}: THE FIRST SAVE OF A NEW PROJECT: THE FILE (SAVED WITH
 * project.save JUST BEFORE) GOES TO PATH, AND THE PROJECT IS THAT ONE FROM NOW
 * ON. A PROJECT ALREADY THERE THAT SOMEONE HAS OPEN IS NOT WRITTEN OVER
 * (code "locked"). WHEN IT FAILS IT IS STILL OPEN, STILL WITHOUT A PLACE.
 */
static char *
	PROJECT_PLACE(wv_value *ARGS)
{
	WCHAR	*PATH;
	WCHAR	*TEMP;
	char	*HOLDER;
	char	*ANSWER;
	S_JSON	JSON;

	PATH = ARG_WIDE(ARGS, "path");

	if ((PATH == NULL) || (PATH[0] == L'\0') || (wcslen(PATH) >= 1000))
	{
		free(PATH);
		return (ANSWER_FAIL("args", "Where to?"));
	}

	ANSWER = NULL;
	HOLDER = NULL;
	TEMP = LOCALFUNCTION__PATH_PLUS(PATH, L".saving");
	EnterCriticalSection(&G_PROJECT.LOCK);

	if (!G_PROJECT.OPEN || !G_PROJECT.UNTITLED || (TEMP == NULL))
		ANSWER = ANSWER_FAIL("args", "This project has a place already");
	else if (!LOCALFUNCTION__LOCK_TAKE(PATH, 0, &HOLDER))
	{
		/* NOBODY HAS IT: THE FOLDER CANNOT BE WRITTEN TO */
		if (HOLDER == NULL)
			ANSWER = ANSWER_FAIL_WINDOWS("write", "Save", GetLastError());
		else
			ANSWER = LOCALFUNCTION__ANSWER_LOCKED(HOLDER);
	}
	else if (
		!CopyFileW(G_PROJECT.PATH, TEMP, FALSE) ||
		!LOCALFUNCTION__FILE_SWAP(TEMP, PATH, MOVEFILE_WRITE_THROUGH)
	)
	{
		ANSWER = ANSWER_FAIL_WINDOWS("write", "Save", GetLastError());
		DeleteFileW(TEMP);
		LOCALFUNCTION__LOCK_FREE(PATH);
	}

	if (ANSWER == NULL)
	{
		LOCALFUNCTION__LOCK_FREE(G_PROJECT.PATH);
		DeleteFileW(G_PROJECT.PATH);
		wcscpy(G_PROJECT.PATH, PATH);
		G_PROJECT.UNTITLED = 0;
		G_PROJECT.LOCKED = 1;
		JSON_INIT(&JSON);
		LOCALFUNCTION__STATE(&JSON);
		ANSWER = ANSWER_OK_JSON(&JSON);
	}

	LeaveCriticalSection(&G_PROJECT.LOCK);
	free(HOLDER);
	free(TEMP);
	free(PATH);
	return (ANSWER);
}

/*
 * READS THE OPEN PROJECT'S FILE AGAIN: ITS INDEX, AND ITS DATA WHEN DOC IS
 * NOT NULL (free() IT). THE CALLER HOLDS G_PROJECT.LOCK. 0 = NOT THERE,
 * DAMAGED, OR PROTECTED ANOTHER WAY SINCE (ITS HEAD OR KEY CHANGED).
 */
static int
	LOCALFUNCTION__AGAIN(S_INDEX *INDEX, unsigned char **DOC)
{
	const S_SECTION	*DATA;
	HANDLE			FILE;
	int				OK;

	memset(INDEX, 0, sizeof(*INDEX));

	if (!G_PROJECT.OPEN)
		return (0);

	FILE = CreateFileW(
		G_PROJECT.PATH,
		GENERIC_READ,
		FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (FILE == INVALID_HANDLE_VALUE)
		return (0);

	OK = LOCALFUNCTION__INDEX(FILE, INDEX) &&
		(memcmp(INDEX->HEAD, G_PROJECT.HEAD, PROJECT_HEAD) == 0);

	if (OK && (DOC != NULL))
	{
		DATA = LOCALFUNCTION__DATA_OF(FILE, INDEX);
		*DOC = NULL;

		if (DATA != NULL)
			*DOC = LOCALFUNCTION__SECTION_OPEN(
				FILE,
				INDEX->HEAD,
				G_PROJECT.KEY,
				DATA
			);

		OK = (*DOC != NULL);
	}

	CloseHandle(FILE);
	return (OK);
}

/* project.reload: THE DATA AS THE FILE HAS IT NOW (ANOTHER PC SAVED IT) */
static char *
	PROJECT_RELOAD(wv_value *ARGS)
{
	unsigned char	*DOC;
	S_INDEX			INDEX;
	S_JSON			JSON;
	int				OK;

	(void)ARGS;
	DOC = NULL;
	EnterCriticalSection(&G_PROJECT.LOCK);
	OK = LOCALFUNCTION__AGAIN(&INDEX, &DOC);
	LeaveCriticalSection(&G_PROJECT.LOCK);
	free(INDEX.LIST);

	if (!OK)
		return (ANSWER_FAIL("read", "The project could not be read again"));

	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "doc");
	JSON_STRING(&JSON, (const char *)DOC);
	JSON_OBJECT_END(&JSON);
	CRYPTO_WIPE(DOC, strlen((char *)DOC));
	free(DOC);
	return (ANSWER_OK_JSON(&JSON));
}

/*
 * project.lock {mode}: WHO SAVES. "check": IS IT STILL US. "take": WE SAVE
 * FROM NOW ON, IF THE LOCK IS FREE; "force": EVEN IF SOMEONE WHO IS GONE
 * STILL HAS IT. "guest": WE DO NOT ANY MORE. ANSWERS {mine}.
 */
static char *
	PROJECT_LOCK(wv_value *ARGS)
{
	const char	*MODE;
	char		*HOLDER;
	S_INDEX		INDEX;
	S_JSON		JSON;
	int			MINE;

	MODE = TEXT_OR(ARG_STRING(ARGS, "mode"), "check");
	EnterCriticalSection(&G_PROJECT.LOCK);

	if (!G_PROJECT.OPEN || (G_PROJECT.READONLY && !G_PROJECT.GUEST))
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		return (ANSWER_FAIL("readonly", "This project is open read-only"));
	}

	MINE = G_PROJECT.LOCKED && LOCALFUNCTION__LOCK_STILL_OURS();

	if (strcmp(MODE, "guest") == 0)
	{
		if (MINE)
			LOCALFUNCTION__LOCK_FREE(G_PROJECT.PATH);

		MINE = 0;
	}
	else if (!MINE && (strcmp(MODE, "check") != 0))
	{
		HOLDER = NULL;
		INDEX.LIST = NULL;

		/* THE WAYS IN MAY HAVE CHANGED SINCE WE OPENED IT */
		MINE = LOCALFUNCTION__AGAIN(&INDEX, NULL) &&
			LOCALFUNCTION__LOCK_TAKE(
				G_PROJECT.PATH,
				strcmp(MODE, "force") == 0,
				&HOLDER
			);

		if (MINE)
		{
			memcpy(G_PROJECT.SLOTS, INDEX.SLOTS, sizeof(G_PROJECT.SLOTS));
			G_PROJECT.SLOT_COUNT = INDEX.SLOT_COUNT;
		}

		CRYPTO_WIPE(INDEX.SLOTS, sizeof(INDEX.SLOTS));
		free(INDEX.LIST);
		free(HOLDER);
	}

	G_PROJECT.LOCKED = MINE;
	G_PROJECT.READONLY = !MINE;
	G_PROJECT.GUEST = !MINE;
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "mine");
	JSON_BOOL(&JSON, MINE);
	JSON_OBJECT_END(&JSON);
	LeaveCriticalSection(&G_PROJECT.LOCK);
	return (ANSWER_OK_JSON(&JSON));
}

/* project.close: THE KEY IS FORGOTTEN, THE LOCK GIVEN BACK */
static char *
	PROJECT_CLOSE(wv_value *ARGS)
{
	S_JSON	JSON;

	(void)ARGS;
	EnterCriticalSection(&G_PROJECT.LOCK);
	LOCALFUNCTION__FORGET();
	JSON_INIT(&JSON);
	LOCALFUNCTION__STATE(&JSON);
	LeaveCriticalSection(&G_PROJECT.LOCK);
	return (ANSWER_OK_JSON(&JSON));
}

static char *
	PROJECT_STATE(wv_value *ARGS)
{
	S_JSON	JSON;

	(void)ARGS;
	EnterCriticalSection(&G_PROJECT.LOCK);
	JSON_INIT(&JSON);
	LOCALFUNCTION__STATE(&JSON);
	LeaveCriticalSection(&G_PROJECT.LOCK);
	return (ANSWER_OK_JSON(&JSON));
}

/* THE PROGRAM IS CLOSING: THE SAME AS project.close */
static void
	PROJECT_END(void)
{
	EnterCriticalSection(&G_PROJECT.LOCK);
	LOCALFUNCTION__FORGET();
	LeaveCriticalSection(&G_PROJECT.LOCK);
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                  THE COMMANDS OF THE PAGE                |  //\\  */
/* '""""' #==========================================================# '""""' */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                     PROTECTION AND KEYS                  |  \\//  */
/*   \/   #==========================================================#   \/   */
/*
 * WHO MAY CHANGE THE WAYS IN: THE PROJECT IS ALREADY OPEN, BUT SOMEONE AT
 * AN UNLOCKED PC MUST NOT CHANGE THE PASSWORD. SO ONE OF THESE MUST BE
 * GIVEN AGAIN: "old" (THE PASSWORD) OR "recovery", OR A USB KEY OF THIS
 * PROJECT MUST BE PLUGGED IN. THE CALLER HOLDS G_PROJECT.LOCK. 1 = YES.
 */
static int
	LOCALFUNCTION__AUTH(wv_value *ARGS)
{
	unsigned char	KEY[CRYPTO_KEY];
	const char		*BY;
	int				OK;

	if (
		!G_PROJECT.OPEN ||
		G_PROJECT.READONLY ||
		!LOCALFUNCTION__IS_PROTECTED(G_PROJECT.HEAD)
	)
		return (0);

	OK = LOCALFUNCTION__UNLOCK(
		G_PROJECT.HEAD,
		G_PROJECT.SLOTS,
		G_PROJECT.SLOT_COUNT,
		ARG_STRING(ARGS, "old"),
		ARG_STRING(ARGS, "recovery"),
		KEY,
		&BY
	);
	OK = OK && (memcmp(KEY, G_PROJECT.KEY, CRYPTO_KEY) == 0);
	CRYPTO_WIPE(KEY, sizeof(KEY));
	return (OK);
}

/* .bak1 ... .bak10 GET THE SAME SLOTS (THEY HAVE THE SAME PROJECT KEY) */
static void
	LOCALFUNCTION__RESLOT_BACKUPS(const S_WRITE *HOW)
{
	WCHAR	*PATH;
	DWORD	AT;

	for (AT = 1; AT <= PROJECT_BACKUPS; AT++)
	{
		PATH = LOCALFUNCTION__BACKUP_PATH(G_PROJECT.PATH, AT);

		if (PATH != NULL)
			LOCALFUNCTION__RESLOT(PATH, HOW);

		free(PATH);

		/* OLD ONES NEXT TO IT, NOT MOVED YET (NO SAVE SINCE) */
		PATH = LOCALFUNCTION__BACKUP_OLD(G_PROJECT.PATH, AT);

		if (PATH != NULL)
			LOCALFUNCTION__RESLOT(PATH, HOW);

		free(PATH);
	}
}

/* .bak1 ... .bak10 ARE DELETED (IN %TEMP% AND OLD ONES): THEY ARE NOT ENCRYPTED */
static void
	LOCALFUNCTION__BACKUPS_DROP(void)
{
	WCHAR	*PATH;
	DWORD	AT;

	for (AT = 1; AT <= PROJECT_BACKUPS; AT++)
	{
		PATH = LOCALFUNCTION__BACKUP_PATH(G_PROJECT.PATH, AT);

		if (PATH != NULL)
			DeleteFileW(PATH);

		free(PATH);
		PATH = LOCALFUNCTION__BACKUP_OLD(G_PROJECT.PATH, AT);

		if (PATH != NULL)
			DeleteFileW(PATH);

		free(PATH);
	}
}

/*
 * WRITES THE OPEN PROJECT AGAIN WITH NEW SLOTS (AND ITS BACKUPS TOO).
 * THE CALLER HOLDS G_PROJECT.LOCK. NULL = DONE, ELSE THE ANSWER TO GIVE.
 */
static char *
	LOCALFUNCTION__SLOTS_SET(const unsigned char *SLOTS, DWORD COUNT)
{
	S_WRITE	HOW;

	LOCALFUNCTION__HOW_NOW(&HOW);
	HOW.SLOTS = SLOTS;
	HOW.SLOT_COUNT = COUNT;

	if (!LOCALFUNCTION__RESLOT(G_PROJECT.PATH, &HOW))
		return (ANSWER_FAIL_WINDOWS("write", "Save", GetLastError()));

	LOCALFUNCTION__RESLOT_BACKUPS(&HOW);
	memcpy(G_PROJECT.SLOTS, SLOTS, COUNT * PROJECT_SLOT);
	G_PROJECT.SLOT_COUNT = COUNT;
	return (NULL);
}

/* {state, recovery}: AFTER PROTECTING, OR A NEW RECOVERY CODE */
static char *
	LOCALFUNCTION__ANSWER_RECOVERY(const char *CODE)
{
	S_JSON	JSON;

	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "state");
	LOCALFUNCTION__STATE(&JSON);
	JSON_KEY(&JSON, "recovery");

	if (CODE != NULL)
		JSON_STRING(&JSON, CODE);
	else
		JSON_NULL(&JSON);

	JSON_OBJECT_END(&JSON);
	return (ANSWER_OK_JSON(&JSON));
}

/*
 * project.protect {password, doc, files, preview}: TURNS PROTECTION ON. A
 * NEW PROJECT KEY, A PASSWORD SLOT AND A RECOVERY SLOT; EVERY PART IS
 * ENCRYPTED. THE OLD BACKUPS ARE NOT, SO THEY ARE DELETED. ANSWERS
 * {state, recovery}: THE RECOVERY CODE IS SHOWN ONLY THIS ONCE.
 */
static char *
	PROJECT_PROTECT(wv_value *ARGS)
{
	const char		*PASSWORD;
	unsigned char	HEAD[PROJECT_HEAD];
	unsigned char	KEY[CRYPTO_KEY];
	unsigned char	SLOTS[2 * PROJECT_SLOT];
	char			CODE[PROJECT_RECOVERY + 8];
	char			CLEAN[PROJECT_RECOVERY + 1];
	char			*ANSWER;
	S_WRITE			HOW;
	int				OK;

	PASSWORD = ARG_STRING(ARGS, "password");

	if ((PASSWORD == NULL) || (strlen(PASSWORD) < 8))
		return (ANSWER_FAIL("args", "A password of 8 or more characters"));

	EnterCriticalSection(&G_PROJECT.LOCK);

	if (LOCALFUNCTION__IS_PROTECTED(G_PROJECT.HEAD))
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		return (ANSWER_FAIL("protected", "It is already protected"));
	}

	memcpy(HEAD, G_PROJECT.HEAD, PROJECT_HEAD);
	LOCALFUNCTION__PUT32(HEAD + 12, PROJECT_PROTECTED);
	OK = CRYPTO_RANDOM(KEY, CRYPTO_KEY) &&
		LOCALFUNCTION__RECOVERY_NEW(CODE) &&
		LOCALFUNCTION__RECOVERY_CLEAN(CODE, CLEAN) &&
		LOCALFUNCTION__SLOT_MAKE(
			SLOTS,
			PROJECT_SLOT_PASSWORD,
			NULL,
			PASSWORD,
			NULL,
			HEAD,
			KEY
		) &&
		LOCALFUNCTION__SLOT_MAKE(
			SLOTS + PROJECT_SLOT,
			PROJECT_SLOT_RECOVERY,
			NULL,
			CLEAN,
			NULL,
			HEAD,
			KEY
		);
	CRYPTO_WIPE(CLEAN, sizeof(CLEAN));

	if (!OK)
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		CRYPTO_WIPE(KEY, sizeof(KEY));
		return (ANSWER_FAIL("crypto", "Windows' cryptography did not work"));
	}

	memset(&HOW, 0, sizeof(HOW));
	HOW.HEAD = HEAD;
	HOW.KEY = KEY;
	HOW.SLOTS = SLOTS;
	HOW.SLOT_COUNT = 2;
	HOW.OLD_HEAD = G_PROJECT.HEAD;
	HOW.OLD_KEY = G_PROJECT.KEY;
	ANSWER = LOCALFUNCTION__SAVE(ARGS, &HOW, 0);

	if (ANSWER != NULL)
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		CRYPTO_WIPE(KEY, sizeof(KEY));
		CRYPTO_WIPE(CODE, sizeof(CODE));
		return (ANSWER);
	}

	LOCALFUNCTION__BACKUPS_DROP();
	memcpy(G_PROJECT.HEAD, HEAD, PROJECT_HEAD);
	memcpy(G_PROJECT.KEY, KEY, CRYPTO_KEY);
	memcpy(G_PROJECT.SLOTS, SLOTS, sizeof(SLOTS));
	G_PROJECT.SLOT_COUNT = 2;
	G_PROJECT.UNLOCKED_BY = "password";
	CRYPTO_WIPE(KEY, sizeof(KEY));
	ANSWER = LOCALFUNCTION__ANSWER_RECOVERY(CODE);
	LeaveCriticalSection(&G_PROJECT.LOCK);
	CRYPTO_WIPE(CODE, sizeof(CODE));
	return (ANSWER);
}

/*
 * project.unprotect {old | recovery, doc, files, preview}: TURNS
 * PROTECTION OFF. EVERY PART IS WRITTEN AGAIN AS IT IS. THE BACKUPS STAY
 * ENCRYPTED, AND OPEN WITH THE WAYS IN THEY HAD.
 */
static char *
	PROJECT_UNPROTECT(wv_value *ARGS)
{
	unsigned char	HEAD[PROJECT_HEAD];
	unsigned char	OLD_HEAD[PROJECT_HEAD];
	unsigned char	OLD_KEY[CRYPTO_KEY];
	char			*ANSWER;
	S_WRITE			HOW;

	EnterCriticalSection(&G_PROJECT.LOCK);

	if (!LOCALFUNCTION__AUTH(ARGS))
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		return (ANSWER_FAIL("auth", "The password, the recovery code or "
			"a USB key of this project is needed"));
	}

	memcpy(OLD_HEAD, G_PROJECT.HEAD, PROJECT_HEAD);
	memcpy(OLD_KEY, G_PROJECT.KEY, CRYPTO_KEY);
	memcpy(HEAD, G_PROJECT.HEAD, PROJECT_HEAD);
	LOCALFUNCTION__PUT32(HEAD + 12, 0);
	memset(&HOW, 0, sizeof(HOW));
	HOW.HEAD = HEAD;
	HOW.KEY = OLD_KEY;
	HOW.OLD_HEAD = OLD_HEAD;
	HOW.OLD_KEY = OLD_KEY;
	ANSWER = LOCALFUNCTION__SAVE(ARGS, &HOW, 0);

	if (ANSWER != NULL)
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		CRYPTO_WIPE(OLD_KEY, sizeof(OLD_KEY));
		return (ANSWER);
	}

	memcpy(G_PROJECT.HEAD, HEAD, PROJECT_HEAD);
	CRYPTO_WIPE(G_PROJECT.KEY, sizeof(G_PROJECT.KEY));
	CRYPTO_WIPE(G_PROJECT.SLOTS, sizeof(G_PROJECT.SLOTS));
	CRYPTO_WIPE(OLD_KEY, sizeof(OLD_KEY));
	G_PROJECT.SLOT_COUNT = 0;
	G_PROJECT.UNLOCKED_BY = "plain";
	ANSWER = LOCALFUNCTION__ANSWER_RECOVERY(NULL);
	LeaveCriticalSection(&G_PROJECT.LOCK);
	return (ANSWER);
}

/* project.password {old | recovery | a USB key, password}: A NEW PASSWORD */
static char *
	PROJECT_PASSWORD(wv_value *ARGS)
{
	const char		*PASSWORD;
	unsigned char	SLOTS[PROJECT_MAX_SLOTS * PROJECT_SLOT];
	DWORD			COUNT;
	char			*ANSWER;

	PASSWORD = ARG_STRING(ARGS, "password");

	if ((PASSWORD == NULL) || (strlen(PASSWORD) < 8))
		return (ANSWER_FAIL("args", "A password of 8 or more characters"));

	EnterCriticalSection(&G_PROJECT.LOCK);

	if (!LOCALFUNCTION__AUTH(ARGS))
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		return (ANSWER_FAIL("auth", "The old password, the recovery code "
			"or a USB key of this project is needed"));
	}

	memcpy(SLOTS, G_PROJECT.SLOTS, sizeof(SLOTS));
	COUNT = G_PROJECT.SLOT_COUNT;
	LOCALFUNCTION__SLOTS_DROP(SLOTS, &COUNT, PROJECT_SLOT_PASSWORD, NULL);

	if (
		!LOCALFUNCTION__SLOT_MAKE(
			SLOTS + COUNT * PROJECT_SLOT,
			PROJECT_SLOT_PASSWORD,
			NULL,
			PASSWORD,
			NULL,
			G_PROJECT.HEAD,
			G_PROJECT.KEY
		)
	)
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		return (ANSWER_FAIL("crypto", "Windows' cryptography did not work"));
	}

	ANSWER = LOCALFUNCTION__SLOTS_SET(SLOTS, COUNT + 1);
	CRYPTO_WIPE(SLOTS, sizeof(SLOTS));

	if (ANSWER == NULL)
		ANSWER = LOCALFUNCTION__ANSWER_RECOVERY(NULL);

	LeaveCriticalSection(&G_PROJECT.LOCK);
	return (ANSWER);
}

/* project.recovery {old | recovery | a USB key}: A NEW RECOVERY CODE */
static char *
	PROJECT_RECOVERY_NEW(wv_value *ARGS)
{
	unsigned char	SLOTS[PROJECT_MAX_SLOTS * PROJECT_SLOT];
	char			CODE[PROJECT_RECOVERY + 8];
	char			CLEAN[PROJECT_RECOVERY + 1];
	DWORD			COUNT;
	char			*ANSWER;
	int				OK;

	EnterCriticalSection(&G_PROJECT.LOCK);

	if (!LOCALFUNCTION__AUTH(ARGS))
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		return (ANSWER_FAIL("auth", "The password, the recovery code or "
			"a USB key of this project is needed"));
	}

	memcpy(SLOTS, G_PROJECT.SLOTS, sizeof(SLOTS));
	COUNT = G_PROJECT.SLOT_COUNT;
	LOCALFUNCTION__SLOTS_DROP(SLOTS, &COUNT, PROJECT_SLOT_RECOVERY, NULL);
	OK = LOCALFUNCTION__RECOVERY_NEW(CODE) &&
		LOCALFUNCTION__RECOVERY_CLEAN(CODE, CLEAN) &&
		LOCALFUNCTION__SLOT_MAKE(
			SLOTS + COUNT * PROJECT_SLOT,
			PROJECT_SLOT_RECOVERY,
			NULL,
			CLEAN,
			NULL,
			G_PROJECT.HEAD,
			G_PROJECT.KEY
		);
	CRYPTO_WIPE(CLEAN, sizeof(CLEAN));
	ANSWER = NULL;

	if (!OK)
		ANSWER = ANSWER_FAIL("crypto", "Windows' cryptography did not work");
	else
		ANSWER = LOCALFUNCTION__SLOTS_SET(SLOTS, COUNT + 1);

	if (ANSWER == NULL)
		ANSWER = LOCALFUNCTION__ANSWER_RECOVERY(CODE);

	LeaveCriticalSection(&G_PROJECT.LOCK);
	CRYPTO_WIPE(SLOTS, sizeof(SLOTS));
	CRYPTO_WIPE(CODE, sizeof(CODE));
	return (ANSWER);
}

/* 32 HEX CHARACTERS TO 16 BYTES. 1 = IT WAS ONE */
static int
	LOCALFUNCTION__ID_PARSE(const char *TEXT, unsigned char *ID)
{
	unsigned int	BYTE;
	int				AT;

	if ((TEXT == NULL) || (strlen(TEXT) != PROJECT_ID * 2))
		return (0);

	for (AT = 0; AT < PROJECT_ID; AT++)
	{
		if (sscanf(TEXT + AT * 2, "%2x", &BYTE) != 1)
			return (0);

		ID[AT] = (unsigned char)BYTE;
	}

	return (1);
}

/*
 * project.keys: {protected, slots: [{kind, id, label}], plugged: [{id,
 * label, known}]}: THE WAYS IN, AND THE USB KEYS PLUGGED IN NOW (KNOWN: IT
 * OPENS THIS PROJECT). NO SECRET EVER LEAVES THE EXE.
 */
static char *
	PROJECT_KEYS(wv_value *ARGS)
{
	static const char	*KINDS[] = {"", "password", "usb", "recovery"};
	S_USBKEY			PLUGGED[USBKEY_MAX];
	const unsigned char	*SLOT;
	char				TEXT[PROJECT_ID * 2 + 1];
	char				LABEL[PROJECT_SLOT_LABEL + 1];
	DWORD				KIND;
	DWORD				AT;
	int					COUNT;
	int					ONE;
	int					KNOWN;
	S_JSON				JSON;

	(void)ARGS;
	COUNT = USBKEY_PLUGGED(PLUGGED, USBKEY_MAX);
	EnterCriticalSection(&G_PROJECT.LOCK);
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "state");
	LOCALFUNCTION__STATE(&JSON);
	JSON_KEY(&JSON, "slots");
	JSON_ARRAY_BEGIN(&JSON);

	for (AT = 0; G_PROJECT.OPEN && (AT < G_PROJECT.SLOT_COUNT); AT++)
	{
		SLOT = G_PROJECT.SLOTS + AT * PROJECT_SLOT;
		KIND = LOCALFUNCTION__GET32(SLOT);

		if (KIND > PROJECT_SLOT_RECOVERY)
			continue ;

		LOCALFUNCTION__ID_TEXT(SLOT + 8, TEXT);
		memcpy(LABEL, SLOT + 100, PROJECT_SLOT_LABEL);
		LABEL[PROJECT_SLOT_LABEL] = '\0';
		JSON_OBJECT_BEGIN(&JSON);
		JSON_KEY(&JSON, "kind");
		JSON_STRING(&JSON, KINDS[KIND]);
		JSON_KEY(&JSON, "id");
		JSON_STRING(&JSON, TEXT);
		JSON_KEY(&JSON, "label");
		JSON_STRING(&JSON, LABEL);
		JSON_OBJECT_END(&JSON);
	}

	JSON_ARRAY_END(&JSON);
	JSON_KEY(&JSON, "plugged");
	JSON_ARRAY_BEGIN(&JSON);

	for (ONE = 0; ONE < COUNT; ONE++)
	{
		KNOWN = 0;

		for (AT = 0; G_PROJECT.OPEN && (AT < G_PROJECT.SLOT_COUNT); AT++)
		{
			SLOT = G_PROJECT.SLOTS + AT * PROJECT_SLOT;

			if (
				(LOCALFUNCTION__GET32(SLOT) == PROJECT_SLOT_USB) &&
				(memcmp(SLOT + 8, PLUGGED[ONE].ID, USBKEY_ID) == 0)
			)
				KNOWN = 1;
		}

		LOCALFUNCTION__ID_TEXT(PLUGGED[ONE].ID, TEXT);
		JSON_OBJECT_BEGIN(&JSON);
		JSON_KEY(&JSON, "id");
		JSON_STRING(&JSON, TEXT);
		JSON_KEY(&JSON, "label");
		JSON_STRING(&JSON, PLUGGED[ONE].LABEL);
		JSON_KEY(&JSON, "known");
		JSON_BOOL(&JSON, KNOWN);
		JSON_OBJECT_END(&JSON);
	}

	JSON_ARRAY_END(&JSON);
	JSON_OBJECT_END(&JSON);
	LeaveCriticalSection(&G_PROJECT.LOCK);
	CRYPTO_WIPE(PLUGGED, sizeof(PLUGGED));
	return (ANSWER_OK_JSON(&JSON));
}

/*
 * project.key_add {id, old | recovery}: A USB KEY PLUGGED IN NOW MAY OPEN
 * THE PROJECT. A KEY OF THIS PROJECT PLUGGED IN COUNTS AS AUTH TOO.
 */
static char *
	PROJECT_KEY_ADD(wv_value *ARGS)
{
	S_USBKEY		PLUGGED[USBKEY_MAX];
	unsigned char	SLOTS[PROJECT_MAX_SLOTS * PROJECT_SLOT];
	unsigned char	ID[USBKEY_ID];
	char			TEXT[USBKEY_SECRET * 2 + 1];
	DWORD			COUNT;
	char			*ANSWER;
	int				FOUND;
	int				ONE;
	int				OK;

	if (!LOCALFUNCTION__ID_PARSE(ARG_STRING(ARGS, "id"), ID))
		return (ANSWER_FAIL("args", "Which key?"));

	FOUND = USBKEY_PLUGGED(PLUGGED, USBKEY_MAX);

	for (ONE = 0; ONE < FOUND; ONE++)
		if (memcmp(PLUGGED[ONE].ID, ID, USBKEY_ID) == 0)
			break ;

	if (ONE >= FOUND)
	{
		CRYPTO_WIPE(PLUGGED, sizeof(PLUGGED));
		return (ANSWER_FAIL("missing", "That USB key is not plugged in"));
	}

	EnterCriticalSection(&G_PROJECT.LOCK);

	if (!LOCALFUNCTION__AUTH(ARGS))
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		CRYPTO_WIPE(PLUGGED, sizeof(PLUGGED));
		return (ANSWER_FAIL("auth", "The password or the recovery code is "
			"needed"));
	}

	memcpy(SLOTS, G_PROJECT.SLOTS, sizeof(SLOTS));
	COUNT = G_PROJECT.SLOT_COUNT;
	LOCALFUNCTION__SLOTS_DROP(SLOTS, &COUNT, PROJECT_SLOT_USB, ID);
	LOCALFUNCTION__SECRET_TEXT(PLUGGED[ONE].SECRET, TEXT);
	OK = (COUNT < PROJECT_MAX_SLOTS) &&
		LOCALFUNCTION__SLOT_MAKE(
			SLOTS + COUNT * PROJECT_SLOT,
			PROJECT_SLOT_USB,
			ID,
			TEXT,
			PLUGGED[ONE].LABEL,
			G_PROJECT.HEAD,
			G_PROJECT.KEY
		);
	CRYPTO_WIPE(PLUGGED, sizeof(PLUGGED));
	CRYPTO_WIPE(TEXT, sizeof(TEXT));
	ANSWER = NULL;

	if (!OK)
		ANSWER = ANSWER_FAIL("full", "No more keys can be added");
	else
		ANSWER = LOCALFUNCTION__SLOTS_SET(SLOTS, COUNT + 1);

	if (ANSWER == NULL)
		ANSWER = LOCALFUNCTION__ANSWER_RECOVERY(NULL);

	LeaveCriticalSection(&G_PROJECT.LOCK);
	CRYPTO_WIPE(SLOTS, sizeof(SLOTS));
	return (ANSWER);
}

/* project.key_remove {id, old | recovery | a USB key}: IT OPENS NO MORE */
static char *
	PROJECT_KEY_REMOVE(wv_value *ARGS)
{
	unsigned char	SLOTS[PROJECT_MAX_SLOTS * PROJECT_SLOT];
	unsigned char	ID[USBKEY_ID];
	DWORD			COUNT;
	char			*ANSWER;

	if (!LOCALFUNCTION__ID_PARSE(ARG_STRING(ARGS, "id"), ID))
		return (ANSWER_FAIL("args", "Which key?"));

	EnterCriticalSection(&G_PROJECT.LOCK);

	if (!LOCALFUNCTION__AUTH(ARGS))
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		return (ANSWER_FAIL("auth", "The password, the recovery code or "
			"a USB key of this project is needed"));
	}

	memcpy(SLOTS, G_PROJECT.SLOTS, sizeof(SLOTS));
	COUNT = G_PROJECT.SLOT_COUNT;
	LOCALFUNCTION__SLOTS_DROP(SLOTS, &COUNT, PROJECT_SLOT_USB, ID);
	ANSWER = LOCALFUNCTION__SLOTS_SET(SLOTS, COUNT);

	if (ANSWER == NULL)
		ANSWER = LOCALFUNCTION__ANSWER_RECOVERY(NULL);

	LeaveCriticalSection(&G_PROJECT.LOCK);
	CRYPTO_WIPE(SLOTS, sizeof(SLOTS));
	return (ANSWER);
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                     PROTECTION AND KEYS                  |  //\\  */
/* '""""' #==========================================================# '""""' */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                  FILES INSIDE THE PROJECT                |  \\//  */
/*   \/   #==========================================================#   \/   */
/*
 * PUTS BYTES INTO THE OPEN PROJECT AS A NEW FILE OF ID, AS A NEW CHUNK
 * WHERE "IEND" WAS (A CRASH HALF WAY LEAVES A CUT CHUNK AT THE END, WHICH
 * THE NEXT OPEN SKIPS AND THE NEXT SAVE DROPS). THE CALLER HOLDS
 * G_PROJECT.LOCK. 1 = DONE.
 */
static int
	LOCALFUNCTION__FILE_PUT(
		const unsigned char *ID,
		const unsigned char *PLAIN,
		unsigned long long SIZE
	)
{
	HANDLE	FILE;
	S_INDEX	INDEX;
	DWORD	ERROR_CODE;
	int		OK;

	/* A GUEST'S WAITS IN THE SESSION FOLDER FOR THE ONE WHO SAVES */
	if (G_PROJECT.OPEN && G_PROJECT.GUEST)
	{
		char	ID_TEXT[PROJECT_ID * 2 + 1];
		char	NAME[PROJECT_ID * 2 + 6];
		WCHAR	PATH[1200];

		LOCALFUNCTION__ID_TEXT(ID, ID_TEXT);

		if (!LOCALFUNCTION__BLOB_PATH(ID_TEXT, NAME, PATH, 1200))
			return (0);

		return (LOCALFUNCTION__SHARED_WRITE(PATH, NAME, PLAIN, SIZE));
	}

	if (!G_PROJECT.OPEN || G_PROJECT.READONLY)
	{
		SetLastError(ERROR_ACCESS_DENIED);
		return (0);
	}

	FILE = CreateFileW(
		G_PROJECT.PATH,
		GENERIC_READ | GENERIC_WRITE,
		FILE_SHARE_READ,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);
	memset(&INDEX, 0, sizeof(INDEX));
	OK = (FILE != INVALID_HANDLE_VALUE) &&
		LOCALFUNCTION__INDEX(FILE, &INDEX) &&
		(memcmp(INDEX.HEAD, G_PROJECT.HEAD, PROJECT_HEAD) == 0);

	/* OVER THE OLD "IEND": THE NEW CHUNK, THEN "IEND" AGAIN */
	OK = OK &&
		LOCALFUNCTION__SEEK(FILE, INDEX.END) &&
		LOCALFUNCTION__SECTION_WRITE(
			FILE,
			G_PROJECT.HEAD,
			G_PROJECT.KEY,
			PROJECT_KIND_FILE,
			ID,
			PLAIN,
			SIZE
		) &&
		LOCALFUNCTION__IEND_WRITE(FILE) &&
		SetEndOfFile(FILE) &&
		FlushFileBuffers(FILE);
	ERROR_CODE = GetLastError();

	if (FILE != INVALID_HANDLE_VALUE)
		CloseHandle(FILE);

	free(INDEX.LIST);
	SetLastError(ERROR_CODE);
	return (OK);
}

/*
 * file.add {path}: PUTS A FILE INTO THE PROJECT AT ONCE (ENCRYPTED WHEN
 * PROTECTED), AS A NEW CHUNK WHERE "IEND" WAS (A CRASH HALF WAY LEAVES A
 * CUT CHUNK AT THE END, WHICH THE NEXT OPEN SKIPS AND THE NEXT SAVE
 * DROPS). ANSWERS {id, name, size}.
 * THE PAGE KEEPS THE ID IN ITS DATA; A FILE NO OBJECT USES ANY MORE IS
 * DROPPED AT THE NEXT SAVE.
 */
static char *
	PROJECT_FILE_ADD(wv_value *ARGS)
{
	WCHAR			*SOURCE_PATH;
	const WCHAR		*NAME;
	HANDLE			SOURCE;
	LARGE_INTEGER	SIZE;
	unsigned char	*PLAIN;
	unsigned char	ID[PROJECT_ID];
	char			ID_TEXT[PROJECT_ID * 2 + 1];
	DWORD			ERROR_CODE;
	int				OK;
	S_JSON			JSON;

	SOURCE_PATH = ARG_WIDE(ARGS, "path");

	if (SOURCE_PATH == NULL)
		return (ANSWER_FAIL("args", "Which file?"));

	SOURCE = CreateFileW(
		SOURCE_PATH,
		GENERIC_READ,
		FILE_SHARE_READ,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (SOURCE == INVALID_HANDLE_VALUE)
	{
		free(SOURCE_PATH);
		return (ANSWER_FAIL_WINDOWS("read", "Add file", GetLastError()));
	}

	if (
		!GetFileSizeEx(SOURCE, &SIZE) ||
		(SIZE.QuadPart > PROJECT_MAX_FILE)
	)
	{
		CloseHandle(SOURCE);
		free(SOURCE_PATH);
		return (ANSWER_FAIL("size", "Files over 512 MB can not be added"));
	}

	PLAIN = (unsigned char *)malloc((size_t)SIZE.QuadPart + 1);
	OK = (PLAIN != NULL) &&
		LOCALFUNCTION__READ_ALL(
			SOURCE,
			PLAIN,
			(unsigned long long)SIZE.QuadPart
		);
	CloseHandle(SOURCE);

	if (!OK || !CRYPTO_RANDOM(ID, PROJECT_ID))
	{
		free(PLAIN);
		free(SOURCE_PATH);
		return (ANSWER_FAIL("read", "The file could not be read"));
	}

	EnterCriticalSection(&G_PROJECT.LOCK);
	OK = LOCALFUNCTION__FILE_PUT(ID, PLAIN, (unsigned long long)SIZE.QuadPart);
	ERROR_CODE = GetLastError();
	LeaveCriticalSection(&G_PROJECT.LOCK);
	CRYPTO_WIPE(PLAIN, (size_t)SIZE.QuadPart);
	free(PLAIN);

	if (!OK)
	{
		free(SOURCE_PATH);
		return (ANSWER_FAIL_WINDOWS("write", "Add file", ERROR_CODE));
	}

	NAME = wcsrchr(SOURCE_PATH, L'\\');

	if (NAME == NULL)
		NAME = SOURCE_PATH;
	else
		NAME++;

	LOCALFUNCTION__ID_TEXT(ID, ID_TEXT);
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "id");
	JSON_STRING(&JSON, ID_TEXT);
	JSON_KEY(&JSON, "name");
	JSON_WSTRING(&JSON, NAME);
	JSON_KEY(&JSON, "size");
	JSON_INT(&JSON, SIZE.QuadPart);
	JSON_OBJECT_END(&JSON);
	free(SOURCE_PATH);
	return (ANSWER_OK_JSON(&JSON));
}

/*
 * file.add_data {name, data}: PUTS BYTES THE PAGE MADE (A PHOTO MADE
 * SMALLER, BASE64, 32 MB AT MOST) INTO THE PROJECT. ANSWERS {id, name,
 * size}, AS file.add.
 */
static char *
	PROJECT_FILE_ADD_DATA(wv_value *ARGS)
{
	unsigned char	*BYTES;
	unsigned char	ID[PROJECT_ID];
	char			ID_TEXT[PROJECT_ID * 2 + 1];
	DWORD			SIZE;
	DWORD			ERROR_CODE;
	int				OK;
	S_JSON			JSON;

	BYTES = OBJFILE_BASE64(ARG_STRING(ARGS, "data"), 0X2000000, &SIZE);

	if ((BYTES == NULL) || (SIZE == 0) || !CRYPTO_RANDOM(ID, PROJECT_ID))
	{
		free(BYTES);
		return (ANSWER_FAIL("args", "Nothing to add"));
	}

	EnterCriticalSection(&G_PROJECT.LOCK);
	OK = LOCALFUNCTION__FILE_PUT(ID, BYTES, SIZE);
	ERROR_CODE = GetLastError();
	LeaveCriticalSection(&G_PROJECT.LOCK);
	free(BYTES);

	if (!OK)
		return (ANSWER_FAIL_WINDOWS("write", "Add file", ERROR_CODE));

	LOCALFUNCTION__ID_TEXT(ID, ID_TEXT);
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "id");
	JSON_STRING(&JSON, ID_TEXT);
	JSON_KEY(&JSON, "name");
	JSON_STRING(&JSON, TEXT_OR(ARG_STRING(ARGS, "name"), "photo.jpg"));
	JSON_KEY(&JSON, "size");
	JSON_INT(&JSON, SIZE);
	JSON_OBJECT_END(&JSON);
	return (ANSWER_OK_JSON(&JSON));
}

/*
 * WHERE THE FILE OF ID WAS THE LAST TIME, IF IT STILL IS: ONLY ITS OWN HEADER
 * IS READ. OVER A SLOW LINE, WALKING THROUGH A PROJECT WITH HUNDREDS OF PHOTOS
 * FOR EACH ONE OF THEM TAKES LONGER THAN THE PHOTO. NULL = NOT THERE (ANY
 * MORE).
 */
static const S_SECTION *
	LOCALFUNCTION__KNOWN(HANDLE FILE, const char *ID_TEXT)
{
	const S_SECTION	*ONE;
	unsigned char	BYTES[8 + PROJECT_SECTION];
	DWORD			AT;

	for (AT = 0; AT < G_PROJECT.KNOWN_COUNT; AT++)
	{
		ONE = &G_PROJECT.KNOWN[AT];

		if (
			(ONE->KIND != PROJECT_KIND_FILE) ||
			!LOCALFUNCTION__ID_IS(ONE->ID, ID_TEXT)
		)
			continue ;

		if (
			LOCALFUNCTION__SEEK(FILE, ONE->CHUNK) &&
			LOCALFUNCTION__READ_ALL(FILE, BYTES, sizeof(BYTES)) &&
			(
				LOCALFUNCTION__GET32_BE(BYTES) ==
				(DWORD)(PROJECT_SECTION + ONE->SIZE)
			) &&
			(memcmp(BYTES + 4, "qpSc", 4) == 0) &&
			(LOCALFUNCTION__GET32(BYTES + 8) == PROJECT_KIND_FILE) &&
			(memcmp(BYTES + 12, ONE->ID, PROJECT_ID) == 0) &&
			(memcmp(BYTES + 28, ONE->NONCE, CRYPTO_NONCE) == 0) &&
			(memcmp(BYTES + 40, ONE->TAG, CRYPTO_TAG) == 0)
		)
			return (ONE);

		return (NULL);
	}

	return (NULL);
}

/*
 * THE FILE OF ID IN THE PROJECT ITSELF, IN A NEW BUFFER, OR NULL. THE CALLER
 * HOLDS G_PROJECT.LOCK.
 */
static unsigned char *
	LOCALFUNCTION__FILE_GET_OWN(const char *ID_TEXT, unsigned long long *SIZE)
{
	const S_SECTION	*ONE;
	HANDLE			FILE;
	S_INDEX			INDEX;
	DWORD			AT;
	unsigned char	*PLAIN;

	*SIZE = 0;

	if (!G_PROJECT.OPEN)
		return (NULL);

	FILE = CreateFileW(
		G_PROJECT.PATH,
		GENERIC_READ,
		FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (FILE == INVALID_HANDLE_VALUE)
		return (NULL);

	PLAIN = NULL;
	ONE = LOCALFUNCTION__KNOWN(FILE, ID_TEXT);

	if (ONE != NULL)
	{
		*SIZE = ONE->SIZE;
		PLAIN = LOCALFUNCTION__SECTION_OPEN(
			FILE,
			G_PROJECT.HEAD,
			G_PROJECT.KEY,
			ONE
		);
	}

	if ((PLAIN == NULL) && LOCALFUNCTION__INDEX(FILE, &INDEX))
	{
		for (AT = 0; AT < INDEX.COUNT; AT++)
		{
			if (
				(INDEX.LIST[AT].KIND == PROJECT_KIND_FILE) &&
				LOCALFUNCTION__ID_IS(INDEX.LIST[AT].ID, ID_TEXT)
			)
			{
				PLAIN = LOCALFUNCTION__SECTION_OPEN(
					FILE,
					INDEX.HEAD,
					G_PROJECT.KEY,
					&INDEX.LIST[AT]
				);
				*SIZE = INDEX.LIST[AT].SIZE;
				break ;
			}
		}

		free(G_PROJECT.KNOWN);
		G_PROJECT.KNOWN = INDEX.LIST;
		G_PROJECT.KNOWN_COUNT = INDEX.COUNT;
	}

	CloseHandle(FILE);
	return (PLAIN);
}

/*
 * THE FILE OF ID, IN A NEW BUFFER (*SIZE BYTES), OR NULL: FROM THE PROJECT,
 * ELSE ONE SOMEONE ELSE PUT IN A MOMENT AGO (NOT SAVED INTO IT YET)
 */
static unsigned char *
	LOCALFUNCTION__FILE_GET(const char *ID_TEXT, unsigned long long *SIZE)
{
	unsigned char	*PLAIN;
	char			NAME[PROJECT_ID * 2 + 6];
	WCHAR			PATH[1200];

	PLAIN = LOCALFUNCTION__FILE_GET_OWN(ID_TEXT, SIZE);

	if (PLAIN != NULL)
		return (PLAIN);

	if (!LOCALFUNCTION__BLOB_PATH(ID_TEXT, NAME, PATH, 1200))
		return (NULL);

	return (LOCALFUNCTION__SHARED_READ(PATH, NAME, PROJECT_MAX_FILE, SIZE));
}

/*
 * file.take_in {files}: THE ONE WHO SAVES PUTS THE GUESTS' FILES (THE ONES
 * ON THE LIST THAT WAIT IN THE SESSION FOLDER) INTO THE PROJECT. ANSWERS
 * HOW MANY; FAILS WHEN ONE COULD NOT BE (NOTHING IS LOST: IT STAYS THERE).
 */
static char *
	PROJECT_FILE_TAKE_IN(wv_value *ARGS)
{
	wv_value	*FILES;
	char		TEXT[32];
	int			INDEX;
	int			DONE;
	int			OK;

	FILES = wv_get(ARGS, "files");
	DONE = 0;
	OK = 1;
	EnterCriticalSection(&G_PROJECT.LOCK);

	if (!G_PROJECT.OPEN || G_PROJECT.READONLY)
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		return (ANSWER_FAIL("readonly", "This project is open read-only"));
	}

	for (INDEX = 0; OK && (INDEX < wv_count(FILES)); INDEX++)
	{
		const char			*ID_TEXT = wv_string(wv_at(FILES, INDEX));
		char				NAME[PROJECT_ID * 2 + 6];
		WCHAR				PATH[1200];
		unsigned char		ID[PROJECT_ID];
		unsigned char		*PLAIN;
		unsigned long long	SIZE;

		if (
			!LOCALFUNCTION__BLOB_PATH(ID_TEXT, NAME, PATH, 1200) ||
			(GetFileAttributesW(PATH) == INVALID_FILE_ATTRIBUTES) ||
			!LOCALFUNCTION__ID_PARSE(ID_TEXT, ID)
		)
			continue ;

		/* ALREADY IN IT (AN EARLIER TRY): ONLY THE WAITING ONE GOES */
		PLAIN = LOCALFUNCTION__FILE_GET_OWN(ID_TEXT, &SIZE);

		if (PLAIN == NULL)
		{
			PLAIN = LOCALFUNCTION__SHARED_READ(
				PATH,
				NAME,
				PROJECT_MAX_FILE,
				&SIZE
			);
			OK = (PLAIN != NULL) && LOCALFUNCTION__FILE_PUT(ID, PLAIN, SIZE);
			DONE += OK;
		}

		if (OK)
			DeleteFileW(PATH);

		if (PLAIN != NULL)
			CRYPTO_WIPE(PLAIN, (size_t)SIZE);

		free(PLAIN);
	}

	LeaveCriticalSection(&G_PROJECT.LOCK);

	if (!OK)
		return (ANSWER_FAIL("write", "A file someone added is not in yet"));

	snprintf(TEXT, sizeof(TEXT), "%d", DONE);
	return (ANSWER_OK_RAW(TEXT));
}

/* file.extract {id, path}: WRITES THE FILE OUT TO PATH */
static char *
	PROJECT_FILE_EXTRACT(wv_value *ARGS)
{
	WCHAR				*TARGET;
	unsigned char		*PLAIN;
	unsigned long long	SIZE;
	HANDLE				FILE;
	int					OK;

	TARGET = ARG_WIDE(ARGS, "path");

	if (TARGET == NULL)
		return (ANSWER_FAIL("args", "Where to?"));

	EnterCriticalSection(&G_PROJECT.LOCK);
	PLAIN = LOCALFUNCTION__FILE_GET(ARG_STRING(ARGS, "id"), &SIZE);
	LeaveCriticalSection(&G_PROJECT.LOCK);

	if (PLAIN == NULL)
	{
		free(TARGET);
		return (ANSWER_FAIL("missing", "That file is not in the project"));
	}

	FILE = CreateFileW(
		TARGET,
		GENERIC_WRITE,
		0,
		NULL,
		CREATE_ALWAYS,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);
	OK = (FILE != INVALID_HANDLE_VALUE) &&
		LOCALFUNCTION__WRITE_ALL(FILE, PLAIN, SIZE);

	if (FILE != INVALID_HANDLE_VALUE)
		CloseHandle(FILE);

	CRYPTO_WIPE(PLAIN, (size_t)SIZE);
	free(PLAIN);
	free(TARGET);

	if (!OK)
		return (ANSWER_FAIL_WINDOWS("write", "Save file", GetLastError()));

	return (ANSWER_OK_RAW("true"));
}

/* file.read {id}: A SMALL FILE (A PICTURE) AS BASE64, FOR THE PAGE */
static char *
	PROJECT_FILE_READ(wv_value *ARGS)
{
	unsigned char		*PLAIN;
	unsigned long long	SIZE;
	S_JSON				JSON;

	EnterCriticalSection(&G_PROJECT.LOCK);
	PLAIN = LOCALFUNCTION__FILE_GET(ARG_STRING(ARGS, "id"), &SIZE);
	LeaveCriticalSection(&G_PROJECT.LOCK);

	if (PLAIN == NULL)
		return (ANSWER_FAIL("missing", "That file is not in the project"));

	if (SIZE > PROJECT_MAX_PICTURE)
	{
		free(PLAIN);
		return (ANSWER_FAIL("size", "Too big to show here: save it out"));
	}

	JSON_INIT(&JSON);
	LOCALFUNCTION__BASE64(&JSON, PLAIN, (size_t)SIZE);
	CRYPTO_WIPE(PLAIN, (size_t)SIZE);
	free(PLAIN);
	return (ANSWER_OK_JSON(&JSON));
}

/*
 * file.part {id, at}: A FILE OF ANY SIZE IN PIECES, FOR WHAT THE PAGE SHOWS (A
 * VIDEO, A PDF). ANSWERS {size, data}: THE WHOLE FILE'S SIZE, AND UP TO 3 MB OF
 * IT FROM at ON, AS BASE64. at BELOW 0: NO MORE OF IT IS WANTED.
 */
static char *
	PROJECT_FILE_PART(wv_value *ARGS)
{
	const char *const	ID = TEXT_OR(ARG_STRING(ARGS, "id"), "");
	const long			AT = (long)ARG_INT(ARGS, "at", 0);
	unsigned long long	COUNT;
	S_JSON				JSON;

	EnterCriticalSection(&G_PROJECT.LOCK);

	if ((AT <= 0) || (strcmp(ID, G_PROJECT_PART.ID) != 0))
		LOCALFUNCTION__PART_FORGET();

	if (AT < 0)
	{
		LeaveCriticalSection(&G_PROJECT.LOCK);
		return (ANSWER_OK_RAW("true"));
	}

	if (G_PROJECT_PART.PLAIN == NULL)
	{
		G_PROJECT_PART.PLAIN = LOCALFUNCTION__FILE_GET(
			ID,
			&G_PROJECT_PART.SIZE
		);
		snprintf(G_PROJECT_PART.ID, sizeof(G_PROJECT_PART.ID), "%s", ID);
	}

	if (
		(G_PROJECT_PART.PLAIN == NULL) ||
		((unsigned long long)AT > G_PROJECT_PART.SIZE)
	)
	{
		LOCALFUNCTION__PART_FORGET();
		LeaveCriticalSection(&G_PROJECT.LOCK);
		return (ANSWER_FAIL("missing", "That file is not in the project"));
	}

	COUNT = G_PROJECT_PART.SIZE - (unsigned long long)AT;

	if (COUNT > PROJECT_PART)
		COUNT = PROJECT_PART;

	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "size");
	JSON_INT(&JSON, (long long)G_PROJECT_PART.SIZE);
	JSON_KEY(&JSON, "data");
	LOCALFUNCTION__BASE64(&JSON, G_PROJECT_PART.PLAIN + AT, (size_t)COUNT);
	JSON_OBJECT_END(&JSON);

	if ((unsigned long long)AT + COUNT >= G_PROJECT_PART.SIZE)
		LOCALFUNCTION__PART_FORGET();

	LeaveCriticalSection(&G_PROJECT.LOCK);
	return (ANSWER_OK_JSON(&JSON));
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                  FILES INSIDE THE PROJECT                |  //\\  */
/* '""""' #==========================================================# '""""' */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                    OBJECTS IN AND OUT                    |  \\//  */
/*   \/   #==========================================================#   \/   */
/*
 * object.export {path, picture, json, files}: AN OBJECT FILE (SHARED/
 * OBJFILE.H) AT PATH: PICTURE IS ITS ICON AS A PNG (BASE64), JSON THE
 * OBJECTS, FILES THE IDS OF THE PROJECT'S FILES THEY USE (EACH ONE IS
 * COPIED IN, NOT ENCRYPTED).
 */
static char *
	PROJECT_OBJECT_EXPORT(wv_value *ARGS)
{
	const char			*JSON_TEXT_OF;
	WCHAR				*PATH;
	wv_value			*FILES;
	unsigned char		*PICTURE;
	unsigned char		*PLAIN;
	unsigned char		ID[PROJECT_ID];
	unsigned long long	SIZE;
	DWORD				PICTURE_SIZE;
	HANDLE				FILE;
	int					AT;
	int					OK;

	PATH = ARG_WIDE(ARGS, "path");
	JSON_TEXT_OF = ARG_STRING(ARGS, "json");
	FILES = wv_get(ARGS, "files");
	PICTURE = OBJFILE_PICTURE(ARG_STRING(ARGS, "picture"), &PICTURE_SIZE);

	if (PICTURE == NULL)
		PICTURE = LOCALFUNCTION__PREVIEW(NULL, &PICTURE_SIZE);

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
		return (ANSWER_FAIL("write", "The object file could not be made"));
	}

	OK = 1;

	for (AT = 0; OK && (AT < wv_count(FILES)); AT++)
	{
		if (!LOCALFUNCTION__ID_PARSE(wv_string(wv_at(FILES, AT)), ID))
			continue ;

		EnterCriticalSection(&G_PROJECT.LOCK);
		PLAIN = LOCALFUNCTION__FILE_GET(wv_string(wv_at(FILES, AT)), &SIZE);
		LeaveCriticalSection(&G_PROJECT.LOCK);

		if (PLAIN == NULL)
			continue ;

		OK = OBJFILE_ADD(FILE, ID, PLAIN, SIZE);
		CRYPTO_WIPE(PLAIN, (size_t)SIZE);
		free(PLAIN);
	}

	OK = OBJFILE_END(FILE, PATH, OK);
	free(PATH);

	if (!OK)
		return (ANSWER_FAIL("write", "The object file could not be written"));

	return (ANSWER_OK_RAW("true"));
}

/* WHAT AN IMPORT CARRIES WHILE THE FILES COME IN: OLD ID -> NEW ID */
typedef struct S_IMPORT
{
	S_JSON	MAP;
	int		FAILED;
}	S_IMPORT;

static int
	LOCALFUNCTION__IMPORT_ONE(
		const unsigned char *OLD,
		const unsigned char *DATA,
		unsigned long long SIZE,
		void *USERDATA
	)
{
	S_IMPORT		*IMPORT;
	unsigned char	ID[PROJECT_ID];
	char			TEXT[PROJECT_ID * 2 + 1];
	int				OK;

	IMPORT = (S_IMPORT *)USERDATA;

	if (!CRYPTO_RANDOM(ID, PROJECT_ID))
		return (0);

	EnterCriticalSection(&G_PROJECT.LOCK);
	OK = LOCALFUNCTION__FILE_PUT(ID, DATA, SIZE);
	LeaveCriticalSection(&G_PROJECT.LOCK);

	if (!OK)
	{
		IMPORT->FAILED = 1;
		return (0);
	}

	LOCALFUNCTION__ID_TEXT(OLD, TEXT);
	JSON_KEY(&IMPORT->MAP, TEXT);
	LOCALFUNCTION__ID_TEXT(ID, TEXT);
	JSON_STRING(&IMPORT->MAP, TEXT);
	return (1);
}

/*
 * object.import {path}: READS AN OBJECT FILE INTO THE OPEN PROJECT. EVERY
 * FILE IN IT GOES IN AT ONCE, UNDER A NEW ID. ANSWERS {json, files: {old:
 * new}}: THE PAGE PUTS THE OBJECTS IN. code "not_object": A PNG, BUT NOT
 * AN OBJECT FILE.
 */
static char *
	PROJECT_OBJECT_IMPORT(wv_value *ARGS)
{
	WCHAR		*PATH;
	char		*TEXT;
	S_IMPORT	IMPORT;
	int			IS_OBJECT;
	S_JSON		JSON;

	PATH = ARG_WIDE(ARGS, "path");

	if (PATH == NULL)
		return (ANSWER_FAIL("args", "Which file?"));

	EnterCriticalSection(&G_PROJECT.LOCK);
	IS_OBJECT = G_PROJECT.OPEN &&
		(!G_PROJECT.READONLY || G_PROJECT.GUEST);
	LeaveCriticalSection(&G_PROJECT.LOCK);

	if (!IS_OBJECT)
	{
		free(PATH);
		return (ANSWER_FAIL("readonly", "This project is open read-only"));
	}

	memset(&IMPORT, 0, sizeof(IMPORT));
	JSON_INIT(&IMPORT.MAP);
	JSON_OBJECT_BEGIN(&IMPORT.MAP);
	TEXT = OBJFILE_READ(PATH, &LOCALFUNCTION__IMPORT_ONE, &IMPORT, &IS_OBJECT);
	free(PATH);
	JSON_OBJECT_END(&IMPORT.MAP);

	if (TEXT == NULL)
	{
		JSON_FREE(&IMPORT.MAP);

		if (!IS_OBJECT)
			return (ANSWER_FAIL("not_object", "Not an object file"));

		if (IMPORT.FAILED)
			return (ANSWER_FAIL("write", "Its files could not be added"));

		return (ANSWER_FAIL("format", "The object file is damaged"));
	}

	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "json");
	JSON_STRING(&JSON, TEXT);
	JSON_KEY(&JSON, "files");
	JSON_RAW(&JSON, JSON_TEXT(&IMPORT.MAP));
	JSON_OBJECT_END(&JSON);
	JSON_FREE(&IMPORT.MAP);
	free(TEXT);
	return (ANSWER_OK_JSON(&JSON));
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                    OBJECTS IN AND OUT                    |  //\\  */
/* '""""' #==========================================================# '""""' */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                         PICTURES                         |  \\//  */
/*   \/   #==========================================================#   \/   */
/*
 * project.peek {path}: THE PICTURE OF A PROJECT FILE (WHAT EXPLORER SHOWS,
 * NEVER ENCRYPTED) AS A PNG IN BASE64, AND WHETHER IT IS PROTECTED: FOR THE
 * START SCREEN'S RECENT PROJECTS. NO PASSWORD, NOTHING ELSE IS READ.
 * ANSWERS {picture, protected}.
 */
static char *
	PROJECT_PEEK(wv_value *ARGS)
{
	WCHAR			*PATH;
	HANDLE			FILE;
	S_INDEX			INDEX;
	unsigned char	*PICTURE;
	unsigned char	IEND[PROJECT_CHUNK];
	int				OK;
	S_JSON			JSON;

	PATH = ARG_WIDE(ARGS, "path");

	if (PATH == NULL)
		return (ANSWER_FAIL("args", "Which file?"));

	FILE = CreateFileW(
		PATH,
		GENERIC_READ,
		FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);
	free(PATH);

	if (FILE == INVALID_HANDLE_VALUE)
		return (ANSWER_FAIL_WINDOWS("read", "Open", GetLastError()));

	if (
		!LOCALFUNCTION__INDEX(FILE, &INDEX) ||
		(INDEX.START > PROJECT_MAX_PREVIEW + 1024)
	)
	{
		free(INDEX.LIST);
		CloseHandle(FILE);
		return (ANSWER_FAIL("format", "Not a Quantum Plan project"));
	}

	free(INDEX.LIST);

	/* THE PICTURE'S CHUNKS, THEN AN "IEND" OF ITS OWN */
	PICTURE = (unsigned char *)malloc((size_t)INDEX.START + PROJECT_CHUNK);
	OK = (PICTURE != NULL) &&
		LOCALFUNCTION__SEEK(FILE, 0) &&
		LOCALFUNCTION__READ_ALL(FILE, PICTURE, INDEX.START);
	CloseHandle(FILE);

	if (!OK)
	{
		free(PICTURE);
		return (ANSWER_FAIL("read", "The file could not be read"));
	}

	LOCALFUNCTION__PUT32_BE(IEND, 0);
	memcpy(IEND + 4, "IEND", 4);
	LOCALFUNCTION__PUT32_BE(
		IEND + 8,
		LOCALFUNCTION__CRC(0XFFFFFFFF, IEND + 4, 4) ^ 0XFFFFFFFF
	);
	memcpy(PICTURE + INDEX.START, IEND, PROJECT_CHUNK);
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "picture");
	LOCALFUNCTION__BASE64(
		&JSON,
		PICTURE,
		(size_t)INDEX.START + PROJECT_CHUNK
	);
	JSON_KEY(&JSON, "protected");
	JSON_BOOL(&JSON, LOCALFUNCTION__IS_PROTECTED(INDEX.HEAD));
	JSON_OBJECT_END(&JSON);
	free(PICTURE);
	return (ANSWER_OK_JSON(&JSON));
}

/*
 * disk.read_picture {path}: A PICTURE FILE (.png .jpg .jpeg .gif .bmp
 * .svg .ico .webp, 32 MB AT MOST) AS BASE64: THE PROJECT'S ICON, OR A
 * PHOTO OF A DEVICE. THE PAGE MAKES IT SMALLER ITSELF.
 */
static char *
	PROJECT_PICTURE_READ(wv_value *ARGS)
{
	WCHAR			*PATH;
	HANDLE			FILE;
	LARGE_INTEGER	SIZE;
	unsigned char	*BYTES;
	const WCHAR		*DOT;
	int				OK;
	S_JSON			JSON;

	PATH = ARG_WIDE(ARGS, "path");
	DOT = NULL;

	if (PATH != NULL)
		DOT = wcsrchr(PATH, L'.');

	if (
		(DOT == NULL) ||
		(
			(_wcsicmp(DOT, L".png") != 0) &&
			(_wcsicmp(DOT, L".jpg") != 0) &&
			(_wcsicmp(DOT, L".jpeg") != 0) &&
			(_wcsicmp(DOT, L".gif") != 0) &&
			(_wcsicmp(DOT, L".bmp") != 0) &&
			(_wcsicmp(DOT, L".svg") != 0) &&
			(_wcsicmp(DOT, L".webp") != 0) &&
			(_wcsicmp(DOT, L".ico") != 0)
		)
	)
	{
		free(PATH);
		return (ANSWER_FAIL("args", "A picture: png, jpg, gif, bmp, svg"));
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

	if (!GetFileSizeEx(FILE, &SIZE) || (SIZE.QuadPart > 0X2000000))
	{
		CloseHandle(FILE);
		return (ANSWER_FAIL("size", "32 MB at most"));
	}

	BYTES = (unsigned char *)malloc((size_t)SIZE.QuadPart + 1);
	OK = (BYTES != NULL) &&
		LOCALFUNCTION__READ_ALL(
			FILE,
			BYTES,
			(unsigned long long)SIZE.QuadPart
		);
	CloseHandle(FILE);

	if (!OK)
	{
		free(BYTES);
		return (ANSWER_FAIL("read", "The file could not be read"));
	}

	JSON_INIT(&JSON);
	LOCALFUNCTION__BASE64(&JSON, BYTES, (size_t)SIZE.QuadPart);
	free(BYTES);
	return (ANSWER_OK_JSON(&JSON));
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                         PICTURES                         |  //\\  */
/* '""""' #==========================================================# '""""' */

#endif /* !PROJECT_H */
