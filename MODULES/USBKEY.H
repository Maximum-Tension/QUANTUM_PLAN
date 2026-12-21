/******************************************************************************\
# H - USBKEY                                     #       Maximum Tension       #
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
|*|                               THE USB KEYS                               |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| A USB KEY IS A NORMAL USB STICK WITH A SMALL SECOND PARTITION THAT HAS   |*|
|*| NO DRIVE LETTER, SO EXPLORER DOES NOT SHOW IT. ITS LABEL IS "QPKEY" AND  |*|
|*| IT HOLDS ONE FILE, QPKEY.BIN: THE KEY'S ID, ITS SECRET AND ITS OWNER'S   |*|
|*| NAME. THE REST OF THE STICK STAYS A NORMAL STICK.                        |*|
|*|                                                                          |*|
|*| WINDOWS STILL MOUNTS A VOLUME WITHOUT A LETTER (\\?\Volume{...}\), SO    |*|
|*| READING THE KEY NEEDS NO ADMINISTRATOR. MAKING ONE DOES: THE STICK IS    |*|
|*| ERASED AND SPLIT BY DISKPART, STARTED WITH A UAC PROMPT.                 |*|
|*|                                                                          |*|
|*| ONE STICK IS ONE KEY FOR EVERY PROJECT: A PROJECT KEEPS A "SLOT" FOR     |*|
|*| EACH KEY THAT MAY OPEN IT (PROJECT.H).                                   |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [QPKEY.BIN: 96 BYTES]                                               : *|
|* : 1|                                                                     : *|
|* : 2| 0  8  "QPKEY" 0 0 1   THE MAGIC                                     : *|
|* : 3| 8  16 ID              THE SAME IN EVERY PROJECT IT OPENS            : *|
|* : 4| 24 32 SECRET          RANDOM, NEVER LEAVES THE EXE                  : *|
|* : 5| 56 32 LABEL           THE OWNER'S NAME, UTF-8, ZERO FILLED          : *|
|* : 6| 88 4  CRC32           OF THE 88 BYTES BEFORE IT                     : *|
|* : 7| 92 4  ZERO                                                          : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef USBKEY_H
#define USBKEY_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "ANSWER.H"
/******* "^^^^^^^^"
 * static char	*ANSWER_FAIL(const char *, const char *);
 * static char	*ANSWER_FAIL_WINDOWS(const char *, const char *, DWORD);
 * static char	*ANSWER_OK_JSON(S_JSON *);
 */
#include "CRYPTO.H"
/******* "^^^^^^^^^"
 * static void	CRYPTO_WIPE(void *, size_t);
 * static int	CRYPTO_RANDOM(unsigned char *, ULONG);
 */
#include <winioctl.h>
/******* "^^^^^^^^^^"
 * #define IOCTL_STORAGE_QUERY_PROPERTY
 * #define IOCTL_STORAGE_GET_DEVICE_NUMBER
 * #define IOCTL_DISK_GET_DRIVE_GEOMETRY_EX
 * typedef	STORAGE_PROPERTY_QUERY;
 * typedef	STORAGE_DEVICE_DESCRIPTOR;
 * typedef	STORAGE_DEVICE_NUMBER;
 * typedef	DISK_GEOMETRY_EX;
 */
#include <shellapi.h>
/******* "^^^^^^^^^^"
 * typedef	SHELLEXECUTEINFOW;
 * BOOL	ShellExecuteExW(SHELLEXECUTEINFOW *);
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] STATE [v] ****************************** */
#define USBKEY_ID 16
#define USBKEY_SECRET 32
#define USBKEY_LABEL 32
#define USBKEY_FILE 96 /* THE SIZE OF QPKEY.BIN */
#define USBKEY_MAX 8 /* KEYS PLUGGED IN AT ONCE THAT ARE LOOKED AT */
#define USBKEY_DISKS 32 /* \\.\PhysicalDrive0 ... 31 */
#define USBKEY_HIDDEN_MB 64 /* THE SIZE OF THE "QPKEY" PARTITION */
#define USBKEY_SMALLEST_MB 256 /* A SMALLER STICK IS NOT USED */
#define USBKEY_WAIT_MS 300000 /* DISKPART: AT MOST 5 MINUTES */

static const unsigned char	G_USBKEY_MAGIC[8] = {
	'Q', 'P', 'K', 'E', 'Y', 0, 0, 1
};

typedef struct S_USBKEY
{
	unsigned char	ID[USBKEY_ID];
	unsigned char	SECRET[USBKEY_SECRET];
	char			LABEL[USBKEY_LABEL + 1];
}	S_USBKEY;

typedef struct S_USBDISK
{
	DWORD				NUMBER; /* \\.\PhysicalDriveNUMBER */
	unsigned long long	SIZE;
	char				NAME[128]; /* VENDOR AND PRODUCT */
	char				LETTERS[64]; /* "E: F:" */
	int					SYSTEM; /* WINDOWS IS ON IT: NEVER TOUCHED */
	int					HAS_KEY;
}	S_USBDISK;
/* ***************************** [^] STATE [^] ****************************** */

/* *************************** [v] SMALL HELPERS [v] ************************ */
/* THE PNG CRC32: THE SAME AS PROJECT.H'S, WRITTEN AGAIN TO STAY ON ITS OWN */
static DWORD
	LOCALFUNCTION__USBKEY_CRC(const unsigned char *DATA, size_t SIZE)
{
	DWORD	CRC;
	size_t	INDEX;
	int		BIT;

	CRC = 0XFFFFFFFF;

	for (INDEX = 0; INDEX < SIZE; INDEX++)
	{
		CRC ^= DATA[INDEX];

		for (BIT = 0; BIT < 8; BIT++)
		{
			if (CRC & 1)
				CRC = (CRC >> 1) ^ 0XEDB88320;
			else
				CRC >>= 1;
		}
	}

	return (CRC ^ 0XFFFFFFFF);
}

/* 1 = THE 96 BYTES ARE A KEY FILE; KEY IS FILLED */
static int
	LOCALFUNCTION__USBKEY_PARSE(const unsigned char *FILE, S_USBKEY *KEY)
{
	DWORD	CRC;

	CRC = (DWORD)FILE[88] | ((DWORD)FILE[89] << 8) |
		((DWORD)FILE[90] << 16) | ((DWORD)FILE[91] << 24);

	if (
		(memcmp(FILE, G_USBKEY_MAGIC, 8) != 0) ||
		(LOCALFUNCTION__USBKEY_CRC(FILE, 88) != CRC)
	)
		return (0);

	memcpy(KEY->ID, FILE + 8, USBKEY_ID);
	memcpy(KEY->SECRET, FILE + 24, USBKEY_SECRET);
	memcpy(KEY->LABEL, FILE + 56, USBKEY_LABEL);
	KEY->LABEL[USBKEY_LABEL] = '\0';
	return (1);
}

/* WHICH DISK A VOLUME OR A DRIVE IS ON. PATH: \\.\E: OR \\?\Volume{...} */
static int
	LOCALFUNCTION__USBKEY_DISK_OF(const WCHAR *PATH, DWORD *NUMBER)
{
	STORAGE_DEVICE_NUMBER	DEVICE;
	HANDLE					HANDLE_OF;
	DWORD					BYTES;
	int						OK;

	HANDLE_OF = CreateFileW(
		PATH,
		0,
		FILE_SHARE_READ | FILE_SHARE_WRITE,
		NULL,
		OPEN_EXISTING,
		0,
		NULL
	);

	if (HANDLE_OF == INVALID_HANDLE_VALUE)
		return (0);

	OK = DeviceIoControl(
		HANDLE_OF,
		IOCTL_STORAGE_GET_DEVICE_NUMBER,
		NULL,
		0,
		&DEVICE,
		sizeof(DEVICE),
		&BYTES,
		NULL
	);
	CloseHandle(HANDLE_OF);

	if (OK)
		*NUMBER = DEVICE.DeviceNumber;

	return (OK);
}

/*
 * CALLS EACH(VOLUME, DISK, USERDATA) FOR EVERY MOUNTED VOLUME LABELED
 * "QPKEY". VOLUME IS ITS \\?\Volume{...}\ PATH, WITH THE BACKSLASH.
 */
static void
	LOCALFUNCTION__USBKEY_VOLUMES(
		void (*EACH)(const WCHAR *, DWORD, void *),
		void *USERDATA
	)
{
	WCHAR	VOLUME[MAX_PATH];
	WCHAR	LABEL[MAX_PATH + 1];
	HANDLE	FIND;
	size_t	LENGTH;
	DWORD	DISK;
	UINT	OLD_MODE;

	/* NO "INSERT A DISK" BOX FOR AN EMPTY CARD READER */
	OLD_MODE = SetErrorMode(SEM_FAILCRITICALERRORS);
	FIND = FindFirstVolumeW(VOLUME, MAX_PATH);

	if (FIND == INVALID_HANDLE_VALUE)
	{
		SetErrorMode(OLD_MODE);
		return ;
	}

	do
	{
		LABEL[0] = L'\0';

		if (
			!GetVolumeInformationW(
				VOLUME,
				LABEL,
				MAX_PATH + 1,
				NULL,
				NULL,
				NULL,
				NULL,
				0
			) ||
			(lstrcmpiW(LABEL, L"QPKEY") != 0)
		)
			continue ;

		/* THE DEVICE ITSELF IS OPENED WITHOUT THE LAST BACKSLASH */
		LENGTH = wcslen(VOLUME);
		DISK = 0XFFFFFFFF;

		if ((LENGTH > 0) && (VOLUME[LENGTH - 1] == L'\\'))
		{
			VOLUME[LENGTH - 1] = L'\0';
			LOCALFUNCTION__USBKEY_DISK_OF(VOLUME, &DISK);
			VOLUME[LENGTH - 1] = L'\\';
		}

		EACH(VOLUME, DISK, USERDATA);
	}
	while (FindNextVolumeW(FIND, VOLUME, MAX_PATH));

	FindVolumeClose(FIND);
	SetErrorMode(OLD_MODE);
}
/* *************************** [^] SMALL HELPERS [^] ************************ */

/* ************************* [v] KEYS PLUGGED IN [v] ************************ */
typedef struct S_USBKEY_FOUND
{
	S_USBKEY	*LIST;
	int			MAX;
	int			COUNT;
}	S_USBKEY_FOUND;

static void
	LOCALFUNCTION__USBKEY_READ_ONE(const WCHAR *VOLUME, DWORD DISK, void *DATA)
{
	S_USBKEY_FOUND	*FOUND;
	WCHAR			PATH[MAX_PATH + 16];
	unsigned char	FILE[USBKEY_FILE];
	HANDLE			HANDLE_OF;
	DWORD			READ;

	(void)DISK;
	FOUND = (S_USBKEY_FOUND *)DATA;

	if (FOUND->COUNT >= FOUND->MAX)
		return ;

	swprintf(PATH, MAX_PATH + 16, L"%lsQPKEY.BIN", VOLUME);
	HANDLE_OF = CreateFileW(
		PATH,
		GENERIC_READ,
		FILE_SHARE_READ,
		NULL,
		OPEN_EXISTING,
		FILE_ATTRIBUTE_NORMAL,
		NULL
	);

	if (HANDLE_OF == INVALID_HANDLE_VALUE)
		return ;

	if (
		ReadFile(HANDLE_OF, FILE, USBKEY_FILE, &READ, NULL) &&
		(READ == USBKEY_FILE) &&
		LOCALFUNCTION__USBKEY_PARSE(FILE, &FOUND->LIST[FOUND->COUNT])
	)
		FOUND->COUNT++;

	CloseHandle(HANDLE_OF);
	CRYPTO_WIPE(FILE, sizeof(FILE));
}

/* THE KEYS PLUGGED IN NOW, UP TO MAX. WIPE THE LIST AFTER USING IT */
static int
	USBKEY_PLUGGED(S_USBKEY *LIST, int MAX)
{
	S_USBKEY_FOUND	FOUND;

	FOUND.LIST = LIST;
	FOUND.MAX = MAX;
	FOUND.COUNT = 0;
	LOCALFUNCTION__USBKEY_VOLUMES(&LOCALFUNCTION__USBKEY_READ_ONE, &FOUND);
	return (FOUND.COUNT);
}
/* ************************* [^] KEYS PLUGGED IN [^] ************************ */

/* ***************************** [v] STICKS [v] ***************************** */
static void
	LOCALFUNCTION__USBKEY_MARK(const WCHAR *VOLUME, DWORD DISK, void *DATA)
{
	S_USBDISK	*ONE;

	(void)VOLUME;
	ONE = (S_USBDISK *)DATA;

	if (DISK == ONE->NUMBER)
		ONE->HAS_KEY = 1;
}

/* 1 = DISK NUMBER IS A USB STICK; ONE IS FILLED (NAME, SIZE, LETTERS ...) */
static int
	LOCALFUNCTION__USBKEY_STICK(DWORD NUMBER, S_USBDISK *ONE)
{
	STORAGE_PROPERTY_QUERY		QUERY;
	STORAGE_DEVICE_DESCRIPTOR	*DESCRIPTOR;
	DISK_GEOMETRY_EX			GEOMETRY;
	unsigned char				BUFFER[1024];
	WCHAR						PATH[64];
	WCHAR						WINDOWS[MAX_PATH];
	HANDLE						DISK;
	DWORD						BYTES;
	DWORD						ON;
	DWORD						DRIVES;
	int							LETTER;
	int							OK;

	memset(ONE, 0, sizeof(*ONE));
	ONE->NUMBER = NUMBER;
	swprintf(PATH, 64, L"\\\\.\\PhysicalDrive%lu", NUMBER);
	DISK = CreateFileW(
		PATH,
		0,
		FILE_SHARE_READ | FILE_SHARE_WRITE,
		NULL,
		OPEN_EXISTING,
		0,
		NULL
	);

	if (DISK == INVALID_HANDLE_VALUE)
		return (0);

	memset(&QUERY, 0, sizeof(QUERY));
	memset(BUFFER, 0, sizeof(BUFFER));
	QUERY.PropertyId = StorageDeviceProperty;
	QUERY.QueryType = PropertyStandardQuery;
	OK = DeviceIoControl(
		DISK,
		IOCTL_STORAGE_QUERY_PROPERTY,
		&QUERY,
		sizeof(QUERY),
		BUFFER,
		sizeof(BUFFER) - 1,
		&BYTES,
		NULL
	);
	DESCRIPTOR = (STORAGE_DEVICE_DESCRIPTOR *)BUFFER;
	OK = OK && (DESCRIPTOR->BusType == BusTypeUsb) &&
		DeviceIoControl(
			DISK,
			IOCTL_DISK_GET_DRIVE_GEOMETRY_EX,
			NULL,
			0,
			&GEOMETRY,
			sizeof(GEOMETRY),
			&BYTES,
			NULL
		);
	CloseHandle(DISK);

	if (!OK)
		return (0);

	ONE->SIZE = (unsigned long long)GEOMETRY.DiskSize.QuadPart;

	if (
		(DESCRIPTOR->VendorIdOffset != 0) &&
		(DESCRIPTOR->VendorIdOffset < sizeof(BUFFER))
	)
		snprintf(
			ONE->NAME,
			sizeof(ONE->NAME),
			"%s",
			(char *)BUFFER + DESCRIPTOR->VendorIdOffset
		);

	if (
		(DESCRIPTOR->ProductIdOffset != 0) &&
		(DESCRIPTOR->ProductIdOffset < sizeof(BUFFER))
	)
		snprintf(
			ONE->NAME + strlen(ONE->NAME),
			sizeof(ONE->NAME) - strlen(ONE->NAME),
			" %s",
			(char *)BUFFER + DESCRIPTOR->ProductIdOffset
		);

	/* THE DRIVE LETTERS ON IT, AND WHETHER WINDOWS IS ONE OF THEM */
	GetWindowsDirectoryW(WINDOWS, MAX_PATH);
	DRIVES = GetLogicalDrives();

	for (LETTER = 0; LETTER < 26; LETTER++)
	{
		if (!(DRIVES & (1UL << LETTER)))
			continue ;

		swprintf(PATH, 64, L"\\\\.\\%lc:", (wint_t)(L'A' + LETTER));

		if (!LOCALFUNCTION__USBKEY_DISK_OF(PATH, &ON) || (ON != NUMBER))
			continue ;

		if (towupper(WINDOWS[0]) == (wint_t)(L'A' + LETTER))
			ONE->SYSTEM = 1;

		if (strlen(ONE->LETTERS) + 4 >= sizeof(ONE->LETTERS))
			continue ;

		if (ONE->LETTERS[0] != '\0')
			strcat(ONE->LETTERS, " ");

		snprintf(
			ONE->LETTERS + strlen(ONE->LETTERS),
			sizeof(ONE->LETTERS) - strlen(ONE->LETTERS),
			"%c:",
			'A' + LETTER
		);
	}

	LOCALFUNCTION__USBKEY_VOLUMES(&LOCALFUNCTION__USBKEY_MARK, ONE);
	return (1);
}

/* {disk, name, size, letters, system, key}: ONE STICK FOR THE PAGE */
static void
	LOCALFUNCTION__USBKEY_STICK_JSON(S_JSON *JSON, const S_USBDISK *ONE)
{
	JSON_OBJECT_BEGIN(JSON);
	JSON_KEY(JSON, "disk");
	JSON_INT(JSON, ONE->NUMBER);
	JSON_KEY(JSON, "name");
	JSON_STRING(JSON, ONE->NAME);
	JSON_KEY(JSON, "size");
	JSON_INT(JSON, (long long)ONE->SIZE);
	JSON_KEY(JSON, "letters");
	JSON_STRING(JSON, ONE->LETTERS);
	JSON_KEY(JSON, "system");
	JSON_BOOL(JSON, ONE->SYSTEM);
	JSON_KEY(JSON, "key");
	JSON_BOOL(JSON, ONE->HAS_KEY);
	JSON_OBJECT_END(JSON);
}

/* usb.list: THE USB STICKS PLUGGED IN, AS [{disk, name, size ...}] */
static char *
	USBKEY_LIST(wv_value *ARGS)
{
	S_USBDISK	ONE;
	DWORD		NUMBER;
	S_JSON		JSON;

	(void)ARGS;
	JSON_INIT(&JSON);
	JSON_ARRAY_BEGIN(&JSON);

	for (NUMBER = 0; NUMBER < USBKEY_DISKS; NUMBER++)
		if (LOCALFUNCTION__USBKEY_STICK(NUMBER, &ONE))
			LOCALFUNCTION__USBKEY_STICK_JSON(&JSON, &ONE);

	JSON_ARRAY_END(&JSON);
	return (ANSWER_OK_JSON(&JSON));
}
/* ***************************** [^] STICKS [^] ***************************** */

/* ************************** [v] MAKING A KEY [v] ************************** */
/*
 * THE DISKPART SCRIPT: THE STICK IS ERASED, MADE GPT (SO EACH PARTITION
 * KEEPS ITS OWN "NO DRIVE LETTER" FLAG), A BIG exFAT PARTITION FOR NORMAL
 * USE AND THE SMALL "QPKEY" ONE AT THE END, WITHOUT A LETTER ANYWHERE.
 */
static int
	LOCALFUNCTION__USBKEY_SCRIPT(
		const WCHAR *PATH,
		DWORD NUMBER,
		unsigned long long SIZE
	)
{
	char	TEXT[1024];
	HANDLE	FILE;
	DWORD	WRITTEN;
	int		OK;

	snprintf(
		TEXT,
		sizeof(TEXT),
		"select disk %lu\r\n"
		"clean\r\n"
		"convert gpt\r\n"
		"create partition primary size=%llu\r\n"
		"format fs=exfat label=\"USB\" quick\r\n"
		"assign\r\n"
		"create partition primary\r\n"
		"format fs=fat label=\"QPKEY\" quick\r\n"
		"gpt attributes=0x8000000000000000\r\n"
		"remove noerr\r\n"
		"exit\r\n",
		NUMBER,
		SIZE / (1024 * 1024) - USBKEY_HIDDEN_MB
	);
	FILE = CreateFileW(
		PATH,
		GENERIC_WRITE,
		0,
		NULL,
		CREATE_ALWAYS,
		FILE_ATTRIBUTE_TEMPORARY,
		NULL
	);

	if (FILE == INVALID_HANDLE_VALUE)
		return (0);

	OK = WriteFile(FILE, TEXT, (DWORD)strlen(TEXT), &WRITTEN, NULL) &&
		(WRITTEN == strlen(TEXT));
	CloseHandle(FILE);
	return (OK);
}

/* RUNS DISKPART AS ADMINISTRATOR (UAC) AND WAITS. *CODE: ITS EXIT CODE */
static int
	LOCALFUNCTION__USBKEY_DISKPART(
		const WCHAR *SCRIPT,
		const WCHAR *LOG,
		DWORD *CODE
	)
{
	SHELLEXECUTEINFOW	RUN;
	WCHAR				SYSTEM[MAX_PATH];
	WCHAR				PROGRAM[MAX_PATH + 16];
	WCHAR				LINE[MAX_PATH * 4];

	GetSystemDirectoryW(SYSTEM, MAX_PATH);
	swprintf(PROGRAM, MAX_PATH + 16, L"%ls\\cmd.exe", SYSTEM);
	swprintf(
		LINE,
		MAX_PATH * 4,
		L"/c \"\"%ls\\diskpart.exe\" /s \"%ls\" > \"%ls\" 2>&1\"",
		SYSTEM,
		SCRIPT,
		LOG
	);
	memset(&RUN, 0, sizeof(RUN));
	RUN.cbSize = sizeof(RUN);
	RUN.fMask = SEE_MASK_NOCLOSEPROCESS | SEE_MASK_NO_CONSOLE;
	RUN.lpVerb = L"runas";
	RUN.lpFile = PROGRAM;
	RUN.lpParameters = LINE;
	RUN.nShow = SW_HIDE;

	if (!ShellExecuteExW(&RUN) || (RUN.hProcess == NULL))
		return (0);

	WaitForSingleObject(RUN.hProcess, USBKEY_WAIT_MS);

	if (!GetExitCodeProcess(RUN.hProcess, CODE))
		*CODE = 1;

	CloseHandle(RUN.hProcess);
	return (1);
}

/* THE LAST LINES OF DISKPART'S LOG, TO SHOW WHAT WENT WRONG */
static void
	LOCALFUNCTION__USBKEY_LOG(const WCHAR *LOG, char *TEXT, size_t SIZE)
{
	char	BUFFER[4096];
	HANDLE	FILE;
	DWORD	READ;
	DWORD	AT;

	TEXT[0] = '\0';
	FILE = CreateFileW(
		LOG,
		GENERIC_READ,
		FILE_SHARE_READ,
		NULL,
		OPEN_EXISTING,
		0,
		NULL
	);

	if (FILE == INVALID_HANDLE_VALUE)
		return ;

	READ = 0;

	if (GetFileSize(FILE, NULL) > sizeof(BUFFER) - 1)
		SetFilePointer(FILE, -(LONG)(sizeof(BUFFER) - 1), NULL, FILE_END);

	ReadFile(FILE, BUFFER, sizeof(BUFFER) - 1, &READ, NULL);
	CloseHandle(FILE);
	BUFFER[READ] = '\0';

	/* THE LOG IS IN THE CONSOLE'S CODE PAGE: ONLY ASCII IS KEPT */
	for (AT = 0; AT < READ; AT++)
		if (((unsigned char)BUFFER[AT] > 126) || (BUFFER[AT] == '\0'))
			BUFFER[AT] = '?';

	snprintf(TEXT, SIZE, "%s", BUFFER);
}

typedef struct S_USBKEY_WAIT
{
	DWORD	DISK;
	WCHAR	VOLUME[MAX_PATH];
}	S_USBKEY_WAIT;

static void
	LOCALFUNCTION__USBKEY_FIND(const WCHAR *VOLUME, DWORD DISK, void *DATA)
{
	S_USBKEY_WAIT	*WAIT;

	WAIT = (S_USBKEY_WAIT *)DATA;

	if (DISK == WAIT->DISK)
		wcscpy(WAIT->VOLUME, VOLUME);
}

/* WRITES A NEW QPKEY.BIN INTO VOLUME. KEY GETS ITS ID AND SECRET */
static int
	LOCALFUNCTION__USBKEY_WRITE(
		const WCHAR *VOLUME,
		const char *LABEL,
		S_USBKEY *KEY
	)
{
	unsigned char	FILE[USBKEY_FILE];
	WCHAR			PATH[MAX_PATH + 16];
	HANDLE			HANDLE_OF;
	DWORD			WRITTEN;
	DWORD			CRC;
	int				OK;

	memset(FILE, 0, sizeof(FILE));
	memset(KEY, 0, sizeof(*KEY));
	memcpy(FILE, G_USBKEY_MAGIC, 8);

	if (!CRYPTO_RANDOM(FILE + 8, USBKEY_ID + USBKEY_SECRET))
		return (0);

	strncpy((char *)FILE + 56, LABEL, USBKEY_LABEL);
	CRC = LOCALFUNCTION__USBKEY_CRC(FILE, 88);
	FILE[88] = (unsigned char)(CRC & 0XFF);
	FILE[89] = (unsigned char)((CRC >> 8) & 0XFF);
	FILE[90] = (unsigned char)((CRC >> 16) & 0XFF);
	FILE[91] = (unsigned char)((CRC >> 24) & 0XFF);
	swprintf(PATH, MAX_PATH + 16, L"%lsQPKEY.BIN", VOLUME);
	SetFileAttributesW(PATH, FILE_ATTRIBUTE_NORMAL);
	HANDLE_OF = CreateFileW(
		PATH,
		GENERIC_WRITE,
		0,
		NULL,
		CREATE_ALWAYS,
		FILE_ATTRIBUTE_HIDDEN | FILE_ATTRIBUTE_SYSTEM,
		NULL
	);

	if (HANDLE_OF == INVALID_HANDLE_VALUE)
	{
		CRYPTO_WIPE(FILE, sizeof(FILE));
		return (0);
	}

	OK = WriteFile(HANDLE_OF, FILE, USBKEY_FILE, &WRITTEN, NULL) &&
		(WRITTEN == USBKEY_FILE) &&
		FlushFileBuffers(HANDLE_OF);
	CloseHandle(HANDLE_OF);
	OK = OK && LOCALFUNCTION__USBKEY_PARSE(FILE, KEY);
	CRYPTO_WIPE(FILE, sizeof(FILE));
	return (OK);
}

/*
 * usb.prepare {disk, name, size, label}: ERASES THE STICK AND MAKES IT A
 * KEY. DISK, NAME AND SIZE MUST STILL BE WHAT usb.list SHOWED (THE NUMBERS
 * MOVE WHEN STICKS ARE PULLED OUT), IT MUST BE USB AND WINDOWS MUST NOT BE
 * ON IT. LABEL IS THE OWNER'S NAME. ANSWERS {id, label}.
 */
static char *
	USBKEY_PREPARE(wv_value *ARGS)
{
	S_USBDISK		ONE;
	S_USBKEY		KEY;
	S_USBKEY_WAIT	WAIT;
	WCHAR			FOLDER[MAX_PATH];
	WCHAR			SCRIPT[MAX_PATH + 32];
	WCHAR			LOG[MAX_PATH + 32];
	char			ID_TEXT[USBKEY_ID * 2 + 1];
	char			TEXT[1200];
	const char		*NAME;
	const char		*LABEL;
	DWORD			CODE;
	DWORD			TRIES;
	int				INDEX;
	S_JSON			JSON;

	NAME = TEXT_OR(ARG_STRING(ARGS, "name"), "");
	LABEL = TEXT_OR(ARG_STRING(ARGS, "label"), "");

	if (
		!ARG_HAS(ARGS, "disk") ||
		(strlen(LABEL) == 0) ||
		(strlen(LABEL) > USBKEY_LABEL)
	)
		return (ANSWER_FAIL("args", "Which stick, and whose key is it?"));

	if (
		!LOCALFUNCTION__USBKEY_STICK((DWORD)ARG_INT(ARGS, "disk", -1), &ONE) ||
		(strcmp(ONE.NAME, NAME) != 0) ||
		((long long)ONE.SIZE != (long long)ARG_INT(ARGS, "size", -1))
	)
		return (ANSWER_FAIL("changed", "The sticks changed: look again"));

	if (ONE.SYSTEM)
		return (ANSWER_FAIL("system", "Windows is on that disk"));

	if (ONE.SIZE / (1024 * 1024) < USBKEY_SMALLEST_MB)
		return (ANSWER_FAIL("small", "The stick is too small (256 MB)"));

	GetTempPathW(MAX_PATH, FOLDER);
	swprintf(
		SCRIPT,
		MAX_PATH + 32,
		L"%lsqp_key_%lu.txt",
		FOLDER,
		GetTickCount()
	);
	swprintf(LOG, MAX_PATH + 32, L"%ls.log", SCRIPT);

	if (!LOCALFUNCTION__USBKEY_SCRIPT(SCRIPT, ONE.NUMBER, ONE.SIZE))
		return (ANSWER_FAIL_WINDOWS("write", "Key", GetLastError()));

	CODE = 1;

	if (!LOCALFUNCTION__USBKEY_DISKPART(SCRIPT, LOG, &CODE))
	{
		CODE = GetLastError();
		DeleteFileW(SCRIPT);

		if (CODE == ERROR_CANCELLED)
			return (ANSWER_FAIL("cancelled", "Windows asked, and it was no"));

		return (ANSWER_FAIL_WINDOWS("diskpart", "Key", CODE));
	}

	DeleteFileW(SCRIPT);
	LOCALFUNCTION__USBKEY_LOG(LOG, TEXT, sizeof(TEXT));
	DeleteFileW(LOG);

	if (CODE != 0)
		return (ANSWER_FAIL("diskpart", TEXT));

	/* WINDOWS MOUNTS THE NEW "QPKEY" VOLUME A MOMENT LATER */
	memset(&WAIT, 0, sizeof(WAIT));
	WAIT.DISK = ONE.NUMBER;

	for (TRIES = 0; (TRIES < 40) && (WAIT.VOLUME[0] == L'\0'); TRIES++)
	{
		LOCALFUNCTION__USBKEY_VOLUMES(&LOCALFUNCTION__USBKEY_FIND, &WAIT);

		if (WAIT.VOLUME[0] == L'\0')
			Sleep(500);
	}

	if (
		(WAIT.VOLUME[0] == L'\0') ||
		!LOCALFUNCTION__USBKEY_WRITE(WAIT.VOLUME, LABEL, &KEY)
	)
		return (ANSWER_FAIL("write", "The stick was split, but the key "
			"could not be written on it. Pull it out, plug it in, and "
			"try again"));

	for (INDEX = 0; INDEX < USBKEY_ID; INDEX++)
		snprintf(ID_TEXT + INDEX * 2, 3, "%02x", KEY.ID[INDEX]);

	CRYPTO_WIPE(&KEY, sizeof(KEY));
	JSON_INIT(&JSON);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "id");
	JSON_STRING(&JSON, ID_TEXT);
	JSON_KEY(&JSON, "label");
	JSON_STRING(&JSON, LABEL);
	JSON_OBJECT_END(&JSON);
	return (ANSWER_OK_JSON(&JSON));
}
/* ************************** [^] MAKING A KEY [^] ************************** */

#endif /* !USBKEY_H */
