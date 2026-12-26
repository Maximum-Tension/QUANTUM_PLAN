/******************************************************************************\
# H - DRIVES                                     #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/24 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/24 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|          USB STICKS, EXTERNAL DISKS, DVD, FLOPPY, CARD READERS           |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| WHAT IS IN THE PC (A LAPTOP'S DVD DRIVE, A CARD READER BEHIND THE FRONT) |*|
|*| BECOMES A PART OF IT; WHAT WAS PLUGGED IN ON USB IS AN OBJECT OF ITS OWN |*|
|*| NEXT TO IT.                                                              |*|
|*|                                                                          |*|
|*| - DISKS: EVERY ROW OF Win32_DiskDrive THAT IS ON USB (DRIVES_DISK). THE  |*|
|*|   STICK SCOPE ITSELF RUNS FROM IS LISTED, BUT NOT CHECKED.               |*|
|*| - DVD: Win32_CDROMDrive, WITHOUT THE ONES THAT ARE ONLY A MOUNTED .iso.  |*|
|*| - FLOPPY AND CARD READERS: BY THE KIND WINDOWS FILES THE DEVICE UNDER. A |*|
|*|   READER THAT IS EMPTY IS A USB DISK WITHOUT A SIZE. ONE READER WITH     |*|
|*|   FOUR SLOTS IS FOUR DISKS WITH ONE SERIAL NUMBER: IT IS KEPT ONCE.      |*|
|*|__________________________________________________________________________|*|
\******************************************************************************/

#ifndef DRIVES_H
#define DRIVES_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "WMI.H"
/******* "^^^^^^^"
 * typedef	T_WMI_ROW;
 * static char					*WMI_TEXT(IWbemClassObject *, const WCHAR *);
 * static unsigned long long	WMI_NUMBER(IWbemClassObject *, const WCHAR *);
 * static int					WMI_QUERY(
 * 	const WCHAR *, const WCHAR *, T_WMI_ROW, void *
 * );
 */
#include "PORTS.H"
/******* "^^^^^^^"
 * struct S_PORTS;
 * static int	LOCALFUNCTION__PORTS_HAS(const char *, const char *);
 */
#include <windows.h>
/******* "^^^^^^^^^"
 * DWORD	GetLogicalDrives(void);
 * UINT		GetDriveTypeW(LPCWSTR);
 * UINT		SetErrorMode(UINT);
 * BOOL		GetVolumeInformationW(
 * 	LPCWSTR, LPWSTR, DWORD, LPDWORD, LPDWORD, LPDWORD, LPWSTR, DWORD
 * );
 * BOOL		DeviceIoControl(
 * 	HANDLE, DWORD, LPVOID, DWORD, LPVOID, DWORD, LPDWORD, LPOVERLAPPED
 * );
 */
/* **************************** [^] INCLUDES [^] **************************** */

#define DRIVES_MAX 32
#define DRIVES_ASK_NUMBER 0X2D1080 /* WHICH DISK A DRIVE LETTER IS ON */

typedef struct S_DRIVE
{
	const char			*TYPE; /* QUANTUM PLAN'S: "usb_stick" ... */
	int					INSIDE; /* A PART OF THE PC */
	int					CHECK;
	char				KEY[96]; /* THE SAME DEVICE HAS THE SAME ONE */
	char				BRAND[48];
	char				MODEL[128];
	char				SERIAL[96];
	char				KIND[32]; /* OF A READER: THE CARDS IT TAKES */
	char				LABEL[96];
	unsigned long long	BYTES;
}	S_DRIVE;

typedef struct S_DRIVES
{
	S_DRIVE			LIST[DRIVES_MAX];
	int				COUNT;
	int				LAPTOP;
	const S_PORTS	*PORTS;
}	S_DRIVES;

/* **************************** [v] HELPERS [v] ***************************** */
/* A DEVICE'S TEXT WITHOUT WHAT WINDOWS HANGS ON IT (" USB Device") */
static void
	LOCALFUNCTION__DRIVES_CLEAN(const char *TEXT, char *CLEAN, size_t SIZE)
{
	static const char	*ENDS[] = {
		" USB Device", " ATA Device", " SCSI CdRom Device",
		" SCSI Disk Device", NULL
	};
	size_t				LENGTH;
	size_t				END;
	int					AT;

	snprintf(CLEAN, SIZE, "%s", TEXT_OR(TEXT, ""));

	for (AT = 0; ENDS[AT] != NULL; AT++)
	{
		LENGTH = strlen(CLEAN);
		END = strlen(ENDS[AT]);

		if (
			(LENGTH > END) &&
			(_stricmp(CLEAN + LENGTH - END, ENDS[AT]) == 0)
		)
			CLEAN[LENGTH - END] = '\0';
	}

	LENGTH = strlen(CLEAN);

	while ((LENGTH > 0) && (CLEAN[LENGTH - 1] == ' '))
		CLEAN[--LENGTH] = '\0';
}

/* THE MAKER, FROM THE WORDS THE MODEL STARTS WITH OR HAS */
static const char *
	LOCALFUNCTION__DRIVES_MAKER(const char *MODEL)
{
	static const char	*TABLE[] = {
		"HL-DT-ST", "LG", "TSSTcorp", "Samsung", "MATSHITA", "Panasonic",
		"PLDS", "Philips Lite-On", "Slimtype", "Lite-On", "LITE-ON", "Lite-On",
		"Optiarc", "Sony", "PIONEER", "Pioneer", "TEAC", "TEAC",
		"SanDisk", "SanDisk", "Kingston", "Kingston", "DataTraveler",
		"Kingston", "JetFlash", "Transcend", "Transcend", "Transcend",
		"Samsung", "Samsung", "Toshiba", "Toshiba", "TOSHIBA", "Toshiba",
		"Lexar", "Lexar", "ADATA", "ADATA", "Verbatim", "Verbatim",
		"Philips", "Philips", "Intenso", "Intenso", "Patriot", "Patriot",
		"Corsair", "Corsair", "PNY", "PNY", "Apacer", "Apacer",
		"Hikvision", "Hikvision", "Everest", "Everest", "Seagate", "Seagate",
		"WD ", "WD", "WDC", "WD", "My Passport", "WD", "Elements", "WD",
		"Crucial", "Crucial", "LaCie", "LaCie", "Hitachi", "Hitachi",
		"Realtek", "Realtek", "Genesys", "Genesys Logic", "O2Micro", "O2Micro",
		"Ricoh", "Ricoh", "JMicron", "JMicron", "Alcor", "Alcor Micro",
		"ASUS", "ASUS", "HP ", "HP", "Sony", "Sony", NULL
	};
	int					AT;

	for (AT = 0; TABLE[AT] != NULL; AT += 2)
		if (LOCALFUNCTION__PORTS_HAS(MODEL, TABLE[AT]))
			return (TABLE[AT + 1]);

	return ("");
}

/*
 * "USBSTOR\DISK&VEN_GENERIC-&PROD_SD/MMC\2007111417&0" -> "2007111417": THE
 * DEVICE, WITHOUT WHICH OF ITS SLOTS IT IS.
 */
static void
	LOCALFUNCTION__DRIVES_KEY(const char *ID, char *KEY, size_t SIZE)
{
	const char	*LAST;
	char		*CUT;

	LAST = strrchr(TEXT_OR(ID, ""), '\\');

	if (LAST == NULL)
		LAST = TEXT_OR(ID, "");
	else
		LAST++;

	snprintf(KEY, SIZE, "%s", LAST);
	CUT = strrchr(KEY, '&');

	if ((CUT != NULL) && (strlen(CUT) <= 3))
		*CUT = '\0';
}

/*
 * THE USB NUMBERS OF A DEVICE, FROM ITS OWN ID OR FROM WHAT IT HANGS ON (A USB
 * DISK IS "USBSTOR\...", ITS PARENT "USB\VID_0951&PID_1666\..."). 1 = IT IS ON
 * USB. cfgmgr32 IS LOOKED UP: IT IS NOT IN OUR LIST OF LIBRARIES.
 */
typedef DWORD	(WINAPI *T_DRIVES_LOCATE)(DWORD *, WCHAR *, ULONG);
typedef DWORD	(WINAPI *T_DRIVES_PARENT)(DWORD *, DWORD, ULONG);
typedef DWORD	(WINAPI *T_DRIVES_ID)(DWORD, WCHAR *, ULONG, ULONG);

static int
	LOCALFUNCTION__DRIVES_USB(
		const char *ID,
		unsigned *VENDOR,
		unsigned *PRODUCT
	)
{
	T_DRIVES_LOCATE	LOCATE;
	T_DRIVES_PARENT	PARENT;
	T_DRIVES_ID		NAME;
	HMODULE			LIBRARY;
	const char		*AT;
	WCHAR			*WIDE;
	WCHAR			TEXT[256];
	DWORD			NODE;
	int				UP;

	*VENDOR = 0;
	*PRODUCT = 0;

	if (ID == NULL)
		return (0);

	AT = strstr(ID, "VID_");

	if ((AT != NULL) && (sscanf(AT, "VID_%x&PID_%x", VENDOR, PRODUCT) == 2))
		return (1);

	LIBRARY = LoadLibraryW(L"cfgmgr32.dll");
	WIDE = UTF8_TO_WIDE(ID);

	if ((LIBRARY == NULL) || (WIDE == NULL))
	{
		free(WIDE);
		return (0);
	}

	LOCATE = (T_DRIVES_LOCATE)(void (*)(void))GetProcAddress(
		LIBRARY,
		"CM_Locate_DevNodeW"
	);
	PARENT = (T_DRIVES_PARENT)(void (*)(void))GetProcAddress(
		LIBRARY,
		"CM_Get_Parent"
	);
	NAME = (T_DRIVES_ID)(void (*)(void))GetProcAddress(
		LIBRARY,
		"CM_Get_Device_IDW"
	);
	UP = 0;

	if (
		(LOCATE != NULL) && (PARENT != NULL) && (NAME != NULL) &&
		(LOCATE(&NODE, WIDE, 0) == 0)
	)
		for (UP = 3; UP > 0; UP--)
		{
			if (
				(PARENT(&NODE, NODE, 0) != 0) ||
				(NAME(NODE, TEXT, 256, 0) != 0)
			)
			{
				UP = 0;
				break ;
			}

			if (swscanf(TEXT, L"USB\\VID_%x&PID_%x", VENDOR, PRODUCT) == 2)
				break ;
		}

	free(WIDE);
	return (UP > 0);
}

/*
 * 1 = IT IS BUILT INTO THE PC: NOT ON USB, OR ON A USB PORT NOBODY CAN REACH.
 * SMALL: A THING LAPTOPS HAVE INSIDE EVEN WHEN THE BOARD DOES NOT SAY SO.
 */
static int
	LOCALFUNCTION__DRIVES_INSIDE(S_DRIVES *DRIVES, const char *ID, int SMALL)
{
	const S_PORTS_USB	*ONE;
	unsigned			VENDOR;
	unsigned			PRODUCT;
	int					AT;

	if (!LOCALFUNCTION__DRIVES_USB(ID, &VENDOR, &PRODUCT))
		return (_strnicmp(TEXT_OR(ID, ""), "USB", 3) != 0);

	for (AT = 0; AT < DRIVES->PORTS->USB_COUNT; AT++)
	{
		ONE = &DRIVES->PORTS->USB[AT];

		if ((ONE->VENDOR == VENDOR) && (ONE->PRODUCT == PRODUCT))
			return (!ONE->REACHED || (SMALL && DRIVES->LAPTOP));
	}

	return (SMALL && DRIVES->LAPTOP);
}

/* THE ONE OF THIS TYPE THAT IS THE SAME DEVICE, OR NULL */
static S_DRIVE *
	LOCALFUNCTION__DRIVES_SAME(
		S_DRIVES *DRIVES,
		const char *TYPE,
		const char *ID
	)
{
	char	KEY[96];
	int		AT;

	LOCALFUNCTION__DRIVES_KEY(ID, KEY, sizeof(KEY));

	for (AT = 0; AT < DRIVES->COUNT; AT++)
		if (
			(strcmp(DRIVES->LIST[AT].TYPE, TYPE) == 0) &&
			(KEY[0] != '\0') &&
			(strcmp(DRIVES->LIST[AT].KEY, KEY) == 0)
		)
			return (&DRIVES->LIST[AT]);

	return (NULL);
}

/* A NEW ONE IN THE LIST, OR NULL (FULL, OR IT IS ALREADY THERE) */
static S_DRIVE *
	LOCALFUNCTION__DRIVES_ADD(
		S_DRIVES *DRIVES,
		const char *TYPE,
		const char *ID,
		const char *MODEL
	)
{
	S_DRIVE	*ONE;

	if (
		(DRIVES->COUNT >= DRIVES_MAX) ||
		(LOCALFUNCTION__DRIVES_SAME(DRIVES, TYPE, ID) != NULL)
	)
		return (NULL);

	ONE = &DRIVES->LIST[DRIVES->COUNT++];
	memset(ONE, 0, sizeof(S_DRIVE));
	ONE->TYPE = TYPE;
	ONE->CHECK = 1;
	LOCALFUNCTION__DRIVES_KEY(ID, ONE->KEY, sizeof(ONE->KEY));
	LOCALFUNCTION__DRIVES_CLEAN(MODEL, ONE->MODEL, sizeof(ONE->MODEL));
	snprintf(
		ONE->BRAND,
		sizeof(ONE->BRAND),
		"%s",
		LOCALFUNCTION__DRIVES_MAKER(ONE->MODEL)
	);
	return (ONE);
}
/* **************************** [^] HELPERS [^] ***************************** */

/* ***************************** [v] DISKS [v] ****************************** */
/*
 * THE NAME SOMEONE GAVE THE DISK ("HELPER", OF ITS FIRST LETTER THAT HAS ONE).
 * RUNS_HERE: 1 WHEN SCOPE.EXE ITSELF IS ON IT.
 */
static void
	LOCALFUNCTION__DRIVES_LABEL(
		unsigned long NUMBER,
		char *LABEL,
		size_t SIZE,
		int *RUNS_HERE
	)
{
	DWORD	ANSWER[3]; /* KIND, NUMBER, PARTITION */
	WCHAR	DEVICE[] = L"\\\\.\\C:";
	WCHAR	ROOT[] = L"C:\\";
	WCHAR	NAME[128];
	WCHAR	SELF[MAX_PATH];
	HANDLE	OPEN;
	DWORD	LETTERS;
	DWORD	DONE;
	UINT	KIND;
	char	*UTF8;
	int		AT;
	int		OURS;

	LETTERS = GetLogicalDrives();
	SELF[0] = L'\0';
	GetModuleFileNameW(NULL, SELF, MAX_PATH);

	for (AT = 2; AT < 26; AT++) /* NOT A: AND B:, A FLOPPY WOULD RATTLE */
	{
		DEVICE[4] = (WCHAR)(L'A' + AT);
		ROOT[0] = (WCHAR)(L'A' + AT);
		KIND = GetDriveTypeW(ROOT);

		if (
			!(LETTERS & (1UL << AT)) ||
			((KIND != DRIVE_REMOVABLE) && (KIND != DRIVE_FIXED))
		)
			continue ;

		OPEN = CreateFileW(
			DEVICE,
			0,
			FILE_SHARE_READ | FILE_SHARE_WRITE,
			NULL,
			OPEN_EXISTING,
			0,
			NULL
		);

		if (OPEN == INVALID_HANDLE_VALUE)
			continue ;

		memset(ANSWER, 0, sizeof(ANSWER));
		OURS = DeviceIoControl(
			OPEN,
			DRIVES_ASK_NUMBER,
			NULL,
			0,
			ANSWER,
			sizeof(ANSWER),
			&DONE,
			NULL
		) && (ANSWER[0] == 7) && (ANSWER[1] == NUMBER); /* 7: A DISK */
		CloseHandle(OPEN);

		if (!OURS)
			continue ;

		if ((SELF[1] == L':') && (towupper(SELF[0]) == ROOT[0]))
			*RUNS_HERE = 1;

		NAME[0] = L'\0';

		if (
			(LABEL[0] == '\0') &&
			GetVolumeInformationW(ROOT, NAME, 128, NULL, NULL, NULL, NULL, 0) &&
			(NAME[0] != L'\0')
		)
		{
			UTF8 = WIDE_TO_UTF8(NAME);
			snprintf(LABEL, SIZE, "%s", TEXT_OR(UTF8, ""));
			free(UTF8);
		}
	}
}

/* 1 = A CARD READER, BY WHAT IT CALLS ITSELF */
static int
	LOCALFUNCTION__DRIVES_READS_CARDS(const char *MODEL)
{
	static const char	*WORDS[] = {
		"Card Reader", "CardReader", "SD/MMC", "SDXC", "SDHC", "SM/xD",
		"MS/MS", "CompactFlash", "Compact Flash", "Multi-Card", "MultiCard",
		"Multi Card", "Multiple Card", "SDDR", "STORAGE DEVICE", NULL
	};
	int					AT;

	for (AT = 0; WORDS[AT] != NULL; AT++)
		if (LOCALFUNCTION__PORTS_HAS(TEXT_OR(MODEL, ""), WORDS[AT]))
			return (1);

	return (0);
}

/*
 * ONE MORE SLOT OF A READER: "CF, SM/xD, SD". A "Generic- SD/MMC" SAYS NOTHING
 * ABOUT WHO MADE IT, SO SUCH A READER GETS NO MODEL.
 */
static void
	LOCALFUNCTION__DRIVES_SLOT(S_DRIVE *ONE, const char *MODEL)
{
	const char	*CARD;

	if (LOCALFUNCTION__PORTS_HAS(TEXT_OR(MODEL, ""), "Compact"))
		CARD = "CF";
	else if (LOCALFUNCTION__PORTS_HAS(TEXT_OR(MODEL, ""), "SM/xD"))
		CARD = "SM/xD";
	else if (LOCALFUNCTION__PORTS_HAS(TEXT_OR(MODEL, ""), "MS/MS"))
		CARD = "MS";
	else
		CARD = "SD";

	if (!LOCALFUNCTION__PORTS_HAS(ONE->KIND, CARD))
	{
		if (ONE->KIND[0] != '\0')
			strcat(ONE->KIND, ", ");

		strcat(ONE->KIND, CARD);
	}

	if (_strnicmp(ONE->MODEL, "Generic", 7) == 0)
		ONE->MODEL[0] = '\0';
}

/*
 * A ROW OF Win32_DiskDrive THAT IS NOT A DISK OF THE PC. MEDIA, BUS: WHAT
 * MSFT_PhysicalDisk SAID OF IT (4 SSD, 3 HDD; 12: A CARD IN A SLOT).
 */
static void
	DRIVES_DISK(
		S_DRIVES *DRIVES,
		IWbemClassObject *ROW,
		unsigned long MEDIA,
		unsigned long BUS
	)
{
	const unsigned long long	BYTES = WMI_NUMBER(ROW, L"Size");
	S_DRIVE						*ONE;
	char						*MODEL;
	char						*ID;
	char						*SERIAL;
	char						*KIND;
	int							RUNS_HERE;

	MODEL = WMI_TEXT(ROW, L"Model");
	ID = WMI_TEXT(ROW, L"PNPDeviceID");
	KIND = WMI_TEXT(ROW, L"MediaType");

	/* A STICK IS NEVER EMPTY, A READER WITHOUT A CARD IS */
	if (
		(BUS == 12) ||
		(BYTES == 0) ||
		LOCALFUNCTION__DRIVES_READS_CARDS(MODEL)
	)
	{
		ONE = LOCALFUNCTION__DRIVES_ADD(DRIVES, "card_reader", ID, MODEL);

		if (ONE != NULL)
			ONE->INSIDE = (BUS == 12) ||
				LOCALFUNCTION__DRIVES_INSIDE(DRIVES, ID, 1);
		else
			ONE = LOCALFUNCTION__DRIVES_SAME(DRIVES, "card_reader", ID);

		if (ONE != NULL)
			LOCALFUNCTION__DRIVES_SLOT(ONE, MODEL);
	}
	else
	{
		if (LOCALFUNCTION__PORTS_HAS(TEXT_OR(KIND, ""), "Removable"))
			ONE = LOCALFUNCTION__DRIVES_ADD(DRIVES, "usb_stick", ID, MODEL);
		else
			ONE = LOCALFUNCTION__DRIVES_ADD(DRIVES, "external_disk", ID, MODEL);

		if (ONE != NULL)
		{
			SERIAL = WMI_TEXT(ROW, L"SerialNumber");
			snprintf(
				ONE->SERIAL, sizeof(ONE->SERIAL), "%s", TEXT_OR(SERIAL, "")
			);
			free(SERIAL);
			ONE->BYTES = BYTES;

			if ((strcmp(ONE->TYPE, "external_disk") == 0) && (MEDIA == 4))
				strcpy(ONE->KIND, "SSD");
			else if ((strcmp(ONE->TYPE, "external_disk") == 0) && (MEDIA == 3))
				strcpy(ONE->KIND, "HDD");

			RUNS_HERE = 0;
			LOCALFUNCTION__DRIVES_LABEL(
				(unsigned long)WMI_NUMBER(ROW, L"Index"),
				ONE->LABEL,
				sizeof(ONE->LABEL),
				&RUNS_HERE
			);

			/* THE HELPER'S OWN STICK IS NOT WHAT THEY CAME TO WRITE DOWN */
			if (RUNS_HERE)
				ONE->CHECK = 0;
		}
	}

	free(MODEL);
	free(ID);
	free(KIND);
}
/* ***************************** [^] DISKS [^] ****************************** */

/* **************************** [v] THE REST [v] **************************** */
static void
	LOCALFUNCTION__DRIVES_DVD(IWbemClassObject *ROW, void *DATA)
{
	static const char	*UNREAL[] = {
		"Virtual", "VBOX", "VMware", "QEMU", "DTSOFT", "DiscSoft", "Elby",
		"CloneDrive", "DAEMON", "ImDisk", "UltraISO", "MagicISO", NULL
	};
	S_DRIVES			*DRIVES;
	S_DRIVE				*ONE;
	char				*NAME;
	char				*ID;
	int					AT;

	DRIVES = (S_DRIVES *)DATA;
	NAME = WMI_TEXT(ROW, L"Name");
	ID = WMI_TEXT(ROW, L"PNPDeviceID");

	for (AT = 0; UNREAL[AT] != NULL; AT++)
		if (
			LOCALFUNCTION__PORTS_HAS(TEXT_OR(NAME, ""), UNREAL[AT]) ||
			LOCALFUNCTION__PORTS_HAS(TEXT_OR(ID, ""), UNREAL[AT])
		)
			break ;

	ONE = NULL;

	if (UNREAL[AT] == NULL)
		ONE = LOCALFUNCTION__DRIVES_ADD(DRIVES, "optical_drive", ID, NAME);

	if (ONE != NULL)
	{
		ONE->INSIDE = LOCALFUNCTION__DRIVES_INSIDE(DRIVES, ID, 0);

		if (
			LOCALFUNCTION__PORTS_HAS(ONE->MODEL, "BD") ||
			LOCALFUNCTION__PORTS_HAS(ONE->MODEL, "Blu")
		)
			strcpy(ONE->KIND, "Blu-ray");
		else if (
			LOCALFUNCTION__PORTS_HAS(ONE->MODEL, "DVDRAM") ||
			LOCALFUNCTION__PORTS_HAS(ONE->MODEL, "DVD-RAM") ||
			LOCALFUNCTION__PORTS_HAS(ONE->MODEL, "DVD+") ||
			LOCALFUNCTION__PORTS_HAS(ONE->MODEL, "DVDRW") ||
			LOCALFUNCTION__PORTS_HAS(ONE->MODEL, "DVD RW") ||
			LOCALFUNCTION__PORTS_HAS(ONE->MODEL, "DVD-RW")
		)
			strcpy(ONE->KIND, "DVD-RW");
		else if (LOCALFUNCTION__PORTS_HAS(ONE->MODEL, "DVD"))
			strcpy(ONE->KIND, "DVD-ROM");
		else if (
			LOCALFUNCTION__PORTS_HAS(ONE->MODEL, "CDRW") ||
			LOCALFUNCTION__PORTS_HAS(ONE->MODEL, "CD-RW")
		)
			strcpy(ONE->KIND, "CD-RW");
		else if (LOCALFUNCTION__PORTS_HAS(ONE->MODEL, "CD"))
			strcpy(ONE->KIND, "CD-ROM");
	}

	free(NAME);
	free(ID);
}

/* "...&VEN_TEAC&PROD_USB_UF000X&REV_0.00\..." -> "TEAC USB UF000X" */
static void
	LOCALFUNCTION__DRIVES_FLOPPY_NAME(const char *ID, char *NAME, size_t SIZE)
{
	const char	*VENDOR;
	const char	*PRODUCT;
	char		*AT;

	NAME[0] = '\0';
	VENDOR = strstr(TEXT_OR(ID, ""), "&VEN_");
	PRODUCT = strstr(TEXT_OR(ID, ""), "&PROD_");

	if ((VENDOR == NULL) || (PRODUCT == NULL) || (PRODUCT < VENDOR))
		return ;

	snprintf(
		NAME,
		SIZE,
		"%.*s %.*s",
		(int)strcspn(VENDOR + 5, "&\\"),
		VENDOR + 5,
		(int)strcspn(PRODUCT + 6, "&\\"),
		PRODUCT + 6
	);

	for (AT = NAME; *AT != '\0'; AT++)
		if (*AT == '_')
			*AT = ' ';
}

/* FLOPPY DRIVES (THEIR OWN CLASS), AND CARD READERS THAT ARE NOT A USB DISK */
static void
	LOCALFUNCTION__DRIVES_OTHER(IWbemClassObject *ROW, void *DATA)
{
	S_DRIVES	*DRIVES;
	S_DRIVE		*ONE;
	char		*NAME;
	char		*ID;
	char		*CLASS;
	char		MODEL[128];
	int			AT;

	DRIVES = (S_DRIVES *)DATA;
	NAME = WMI_TEXT(ROW, L"Name");
	ID = WMI_TEXT(ROW, L"PNPDeviceID");
	CLASS = WMI_TEXT(ROW, L"ClassGuid");
	ONE = NULL;

	if (_strnicmp(TEXT_OR(CLASS, ""), "{4D36E980", 9) == 0)
	{
		LOCALFUNCTION__DRIVES_FLOPPY_NAME(ID, MODEL, sizeof(MODEL));
		ONE = LOCALFUNCTION__DRIVES_ADD(DRIVES, "floppy_drive", ID, MODEL);

		if (ONE != NULL)
			ONE->INSIDE = LOCALFUNCTION__DRIVES_INSIDE(DRIVES, ID, 0);

		/* THERE WAS NEVER ANOTHER SIZE ON USB */
		if ((ONE != NULL) && !ONE->INSIDE)
			strcpy(ONE->KIND, "3.5\"");
	}
	else if (
		!LOCALFUNCTION__PORTS_HAS(TEXT_OR(NAME, ""), "Smart") &&
		(_strnicmp(TEXT_OR(ID, ""), "ROOT\\", 5) != 0) &&
		(_strnicmp(TEXT_OR(ID, ""), "SWD\\", 4) != 0)
	)
	{
		/* THE CARD IN IT WAS FOUND AS A DISK: THE READER'S NAME IS BETTER */
		for (AT = 0; AT < DRIVES->COUNT; AT++)
			if (
				(strcmp(DRIVES->LIST[AT].TYPE, "card_reader") == 0) &&
				DRIVES->LIST[AT].INSIDE
			)
				break ;

		if (AT < DRIVES->COUNT)
		{
			ONE = &DRIVES->LIST[AT];
			LOCALFUNCTION__DRIVES_CLEAN(NAME, ONE->MODEL, sizeof(ONE->MODEL));
			snprintf(
				ONE->BRAND,
				sizeof(ONE->BRAND),
				"%s",
				LOCALFUNCTION__DRIVES_MAKER(ONE->MODEL)
			);
		}
		else
			ONE = LOCALFUNCTION__DRIVES_ADD(DRIVES, "card_reader", ID, NAME);

		if (ONE != NULL)
		{
			ONE->INSIDE = LOCALFUNCTION__DRIVES_INSIDE(DRIVES, ID, 1);
			LOCALFUNCTION__DRIVES_SLOT(ONE, "SD");
		}
	}

	free(NAME);
	free(ID);
	free(CLASS);
}

/*
 * THE DRIVES THAT ARE NOT DISKS. THE THREE CLASSES: FLOPPY DRIVES, "MEMORY
 * TECHNOLOGY" (READERS ON THE BOARD) AND SD HOST CONTROLLERS. THE LAST ONE IS
 * ALSO WHAT A CHEAP TABLET'S OWN DISK HANGS ON (EMMC: THE PC HAS SUCH A DISK).
 */
static void
	DRIVES_FIND(S_DRIVES *DRIVES, int EMMC)
{
	WMI_QUERY(
		L"ROOT\\CIMV2",
		L"SELECT Name, PNPDeviceID FROM Win32_CDROMDrive",
		&LOCALFUNCTION__DRIVES_DVD,
		DRIVES
	);

	if (EMMC)
		WMI_QUERY(
			L"ROOT\\CIMV2",
			L"SELECT Name, PNPDeviceID, ClassGuid FROM Win32_PnPEntity WHERE "
			L"ClassGuid = '{4d36e980-e325-11ce-bfc1-08002be10318}' OR "
			L"ClassGuid = '{4d36e970-e325-11ce-bfc1-08002be10318}' OR "
			L"Name LIKE '%Card Reader%' OR Name LIKE '%CardReader%'",
			&LOCALFUNCTION__DRIVES_OTHER,
			DRIVES
		);
	else
		WMI_QUERY(
			L"ROOT\\CIMV2",
			L"SELECT Name, PNPDeviceID, ClassGuid FROM Win32_PnPEntity WHERE "
			L"ClassGuid = '{4d36e980-e325-11ce-bfc1-08002be10318}' OR "
			L"ClassGuid = '{4d36e970-e325-11ce-bfc1-08002be10318}' OR "
			L"ClassGuid = '{a0a588a4-c46f-4b37-b7ea-c82fe89870c6}' OR "
			L"Name LIKE '%Card Reader%' OR Name LIKE '%CardReader%'",
			&LOCALFUNCTION__DRIVES_OTHER,
			DRIVES
		);
}
/* **************************** [^] THE REST [^] **************************** */

#endif /* !DRIVES_H */
