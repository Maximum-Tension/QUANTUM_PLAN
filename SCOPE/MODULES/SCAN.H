/******************************************************************************\
# H - SCAN                                       #       Maximum Tension       #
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
|*|                           WHAT IS IN THIS PC                             |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| scope.scan LOOKS AT THIS PC AND ANSWERS THE OBJECTS IT FOUND, WITH THE   |*|
|*| FIELD NAMES OF QUANTUM PLAN'S TYPES (TYPES\):                            |*|
|*|                                                                          |*|
|*| - THE PC (desktop_pc OR laptop): ITS PROCESSOR, RAM STICKS, MAINBOARD,   |*|
|*|   DISKS, DVD AND FLOPPY DRIVES, CARD READER, GRAPHICS, NETWORK CARDS,    |*|
|*|   PROGRAMS AND SHARED FOLDERS INSIDE IT, AND HOW MANY SOCKETS IT HAS,    |*|
|*|   USED OR NOT (PORTS.H).                                                 |*|
|*| - EVERY MONITOR (NOT A LAPTOP'S OWN SCREEN).                             |*|
|*| - WHAT IS PLUGGED IN ON USB: STICKS, EXTERNAL DISKS, DVD AND FLOPPY      |*|
|*|   DRIVES, CARD READERS (DRIVES.H).                                       |*|
|*| - KEYBOARDS AND MICE; THE TWO ON ONE WIRELESS RECEIVER ARE ONE OBJECT    |*|
|*|   (input_set).                                                           |*|
|*| - PRINTERS THAT ARE REAL MACHINES: NOT "PRINT TO PDF", XPS, ONENOTE,     |*|
|*|   FAX OR A REMOTE DESKTOP'S PRINTERS.                                    |*|
|*|                                                                          |*|
|*| ON THE WAY IT SAYS WHAT IT IS LOOKING AT (STEPS.H).                      |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [THE ANSWER]                                                        : *|
|* : 1|                                                                     : *|
|* : 2| {computer, items: [{type, name, check, note, fields: {key: text},   : *|
|* : 3|   children: [{type, name, fields}],                                 : *|
|* : 4|   sockets: [{connector, count, from}], sockets_seen: text}]}        : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef SCAN_H
#define SCAN_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "WMI.H"
/******* "^^^^^^^"
 * typedef	T_WMI_ROW;
 * static char					*WMI_TEXT(IWbemClassObject *, const WCHAR *);
 * static unsigned long long	WMI_NUMBER(IWbemClassObject *, const WCHAR *);
 * static char					*WMI_LIST(
 * 	IWbemClassObject *, const WCHAR *, int
 * );
 * static int					WMI_QUERY(
 * 	const WCHAR *, const WCHAR *, T_WMI_ROW, void *
 * );
 */
#include "PORTS.H"
/******* "^^^^^^^"
 * #define PORTS_VGA
 * #define PORTS_HDMI
 * #define PORTS_DP
 * #define PORTS_DVI
 * #define PORTS_KINDS
 * struct S_PORTS;
 * static const char	*G_PORTS_NAMES[PORTS_KINDS];
 * static void			PORTS_FIND(const int *, int, S_PORTS *);
 */
#include "DRIVES.H"
/******* "^^^^^^^^"
 * struct S_DRIVE;
 * struct S_DRIVES;
 * static void	DRIVES_DISK(
 * 	S_DRIVES *, IWbemClassObject *, unsigned long, unsigned long
 * );
 * static void	DRIVES_FIND(S_DRIVES *, int);
 */
#include "SYSTEM.H"
/******* "^^^^^^^^"
 * static char	*SYSTEM_TEXT(IWbemClassObject *);
 */
#include "STEPS.H"
/******* "^^^^^^^"
 * static void	STEPS_BEGIN(const char *);
 * static void	STEPS_ITEM(const char *, int, int);
 */
#include "../../MODULES/ANSWER.H"
/******* "^^^^^^^^^^^^^^^^^^^^^^^"
 * static char	*ANSWER_FAIL(const char *, const char *);
 * static char	*ANSWER_OK_JSON(S_JSON *);
 */
#include <setupapi.h>
/******* "^^^^^^^^^^^"
 * typedef	HDEVINFO;
 * typedef	SP_DEVINFO_DATA;
 * HDEVINFO	SetupDiGetClassDevsW(const GUID *, PCWSTR, HWND, DWORD);
 * BOOL		SetupDiEnumDeviceInfo(HDEVINFO, DWORD, SP_DEVINFO_DATA *);
 * BOOL		SetupDiDestroyDeviceInfoList(HDEVINFO);
 */
#include <math.h>
/******* "^^^^^^^^"
 * double	sqrt(double);
 */
#include <shellapi.h>
/******* "^^^^^^^^^^^^"
 * UINT	ExtractIconExW(LPCWSTR, int, HICON *, HICON *, UINT);
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] STATE [v] ****************************** */
#define SCAN_MAX_CHILDREN 600 /* PROGRAMS CAN BE MANY */
#define SCAN_MAX_INPUTS 24
#define SCAN_MAX_MONITORS 12

/* WHAT A USB DEVICE SAYS IT IS, ON THE BUS ("USB Receiver") */
static const DEVPROPKEY	G_SCAN_BUS_NAME = {
	{
		0X540B947E, 0X8B40, 0X45BC,
		{0XA8, 0XA2, 0X6A, 0X0B, 0X89, 0X4C, 0XBD, 0XA2}
	},
	4
};

/*
 * SetupDiGetDevicePropertyW IS IN WINDOWS (VISTA AND NEWER), BUT NOT IN
 * EVERY MINGW'S libsetupapi (THE 32-BIT ONE LACKS IT): IT IS LOOKED UP IN
 * setupapi.dll WHEN FIRST NEEDED. NULL: NOT THERE (NO NAMES FROM THE BUS).
 */
typedef BOOL	(WINAPI *T_SCAN_GET_PROPERTY)(
	HDEVINFO, SP_DEVINFO_DATA *, const DEVPROPKEY *, DEVPROPTYPE *,
	BYTE *, DWORD, DWORD *, DWORD
);

static T_SCAN_GET_PROPERTY
	LOCALFUNCTION__GET_PROPERTY(void)
{
	static T_SCAN_GET_PROPERTY	FOUND;
	static int					LOOKED;
	HMODULE						LIBRARY;

	if (LOOKED)
		return (FOUND);

	LOOKED = 1;
	LIBRARY = GetModuleHandleW(L"setupapi.dll");

	if (LIBRARY == NULL)
		LIBRARY = LoadLibraryW(L"setupapi.dll");

	if (LIBRARY != NULL)
		FOUND = (T_SCAN_GET_PROPERTY)(void (*)(void))GetProcAddress(
			LIBRARY,
			"SetupDiGetDevicePropertyW"
		);

	return (FOUND);
}

/* ONE KEYBOARD OR MOUSE, AS FOUND */
typedef struct S_SCAN_INPUT
{
	char	ID[24]; /* "046D:C52B", OR "PS2", "BT ..." */
	int		KEYBOARD;
	int		MOUSE;
	char	CONNECTION[16];
	char	NAME[128];
}	S_SCAN_INPUT;

/* ONE MONITOR, FROM THREE WMI CLASSES JOINED BY THEIR INSTANCE NAME */
typedef struct S_SCAN_MONITOR
{
	char	INSTANCE[256];
	char	MAKER[64];
	char	MODEL[128];
	char	SERIAL[64];
	char	YEAR[8];
	char	CONNECTION[16];
	int		INCHES;
	int		INTERNAL;
	int		WIDTH; /* ITS OWN RESOLUTION, FROM ITS EDID (0: NOT KNOWN) */
	int		HEIGHT;
}	S_SCAN_MONITOR;

/* EVERYTHING ONE SCAN CARRIES BETWEEN THE QUERIES */
typedef struct S_SCAN
{
	S_JSON			*JSON;
	int				LAPTOP;
	int				RAM_SLOTS;
	S_SCAN_INPUT	INPUTS[SCAN_MAX_INPUTS];
	int				INPUT_COUNT;
	S_SCAN_MONITOR	MONITORS[SCAN_MAX_MONITORS];
	int				MONITOR_COUNT;
	unsigned long	DISK_KIND[64]; /* MSFT_PhysicalDisk: 3 HDD, 4 SSD */
	unsigned long	DISK_BUS[64]; /* 17 NVME, 7 USB, 12 SD, 13 EMMC */
	S_PORTS			PORTS;
	S_DRIVES		DRIVES;
	char			PC_IP[64];
	char			PC_MAC[32];
	char			PC_MODE[16];
	int				CHILDREN;
}	S_SCAN;
/* ***************************** [^] STATE [^] ****************************** */

/* *************************** [v] SMALL HELPERS [v] ************************ */
/* "key": "text" WHEN THERE IS A TEXT. TEXT IS free()D */
static void
	LOCALFUNCTION__FIELD(S_JSON *JSON, const char *KEY, char *TEXT)
{
	if ((TEXT != NULL) && (TEXT[0] != '\0'))
	{
		JSON_KEY(JSON, KEY);
		JSON_STRING(JSON, TEXT);
	}

	free(TEXT);
}

/* THE SAME, FOR A TEXT THAT IS NOT free()D */
static void
	LOCALFUNCTION__FIELD_TEXT(S_JSON *JSON, const char *KEY, const char *TEXT)
{
	if ((TEXT != NULL) && (TEXT[0] != '\0'))
	{
		JSON_KEY(JSON, KEY);
		JSON_STRING(JSON, TEXT);
	}
}

/* 1 = TEXT HAS WORD IN IT, BIG OR SMALL LETTERS */
static int
	LOCALFUNCTION__HAS(const char *TEXT, const char *WORD)
{
	size_t	LENGTH;

	if ((TEXT == NULL) || (WORD == NULL))
		return (0);

	LENGTH = strlen(WORD);

	for (; *TEXT != '\0'; TEXT++)
		if (_strnicmp(TEXT, WORD, LENGTH) == 0)
			return (1);

	return (0);
}

/* 8589934592 -> "8 GB", 512110190592 -> "477 GB", 2 TB AND UP IN TB */
static void
	LOCALFUNCTION__BYTES(unsigned long long BYTES, int ROUND_GB, char *TEXT)
{
	double	GB;

	GB = (double)BYTES / 1073741824.0;

	if (GB >= 1024.0)
		snprintf(TEXT, 32, "%.1f TB", GB / 1024.0);
	else if (ROUND_GB)
		snprintf(TEXT, 32, "%.0f GB", GB);
	else
		snprintf(TEXT, 32, "%.0f MB", GB * 1024.0);
}

/* THE MAKER OF A USB DEVICE FROM ITS VENDOR NUMBER (THE USUAL ONES) */
static const char *
	LOCALFUNCTION__VENDOR(unsigned VENDOR)
{
	static const struct
	{
		unsigned	ID;
		const char	*NAME;
	}	TABLE[] = {
		{0X046D, "Logitech"}, {0X045E, "Microsoft"}, {0X413C, "Dell"},
		{0X03F0, "HP"}, {0X17EF, "Lenovo"}, {0X1532, "Razer"},
		{0X04F2, "Chicony"}, {0X093A, "PixArt"}, {0X1C4F, "SiGma"},
		{0X258A, "SinoWealth"}, {0X05AC, "Apple"}, {0X0458, "Genius"},
		{0X24AE, "Rapoo"}, {0X04D9, "Holtek"}, {0X1BCF, "Sunplus"},
		{0X046A, "Cherry"}, {0X1A2C, "China Resource"}, {0X0B05, "ASUS"},
		{0X1038, "SteelSeries"}, {0X1B1C, "Corsair"}, {0X3434, "Keychron"},
		{0X2EA8, "Everest"}, {0X320F, "Evision"}, {0X0E8F, "GreenAsia"},
		{0X04CA, "Lite-On"}, {0X0461, "Primax"}, {0X062A, "MosArt"},
		{0X1EA7, "SHARKOON"}, {0X25A7, "Areson"}, {0X2717, "Xiaomi"},
		{0X0000, NULL}
	};
	int		AT;

	for (AT = 0; TABLE[AT].NAME != NULL; AT++)
		if (TABLE[AT].ID == VENDOR)
			return (TABLE[AT].NAME);

	return (NULL);
}

/* THE MAKER OF A MONITOR FROM ITS 3 LETTER PNP CODE */
static const char *
	LOCALFUNCTION__MONITOR_MAKER(const char *CODE)
{
	static const char	*TABLE[] = {
		"DEL", "Dell", "SAM", "Samsung", "GSM", "LG", "LGD", "LG",
		"ACR", "Acer", "AUS", "ASUS", "HWP", "HP", "HPN", "HP",
		"PHL", "Philips", "BNQ", "BenQ", "AOC", "AOC", "LEN", "Lenovo",
		"VSC", "ViewSonic", "SNY", "Sony", "MSI", "MSI", "IVM", "iiyama",
		"NEC", "NEC", "FUS", "Fujitsu", "ENC", "EIZO", "EIZ", "EIZO",
		"GBT", "Gigabyte", "HKC", "HKC", "XMI", "Xiaomi", "AOU", "AOC",
		"TCL", "TCL", "VIZ", "Vizio", "HSD", "HannStar", "HSL", "Hanns-G",
		NULL
	};
	int					AT;

	for (AT = 0; TABLE[AT] != NULL; AT += 2)
		if (_stricmp(TABLE[AT], CODE) == 0)
			return (TABLE[AT + 1]);

	return (CODE);
}
/* *************************** [^] SMALL HELPERS [^] ************************ */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                          THE PC                          |  \\//  */
/*   \/   #==========================================================#   \/   */
static void
	LOCALFUNCTION__CHASSIS(IWbemClassObject *ROW, void *DATA)
{
	VARIANT	VALUE;
	LONG	LOW;
	LONG	HIGH;
	LONG	AT;
	LONG	ONE;
	S_SCAN	*SCAN;

	SCAN = (S_SCAN *)DATA;
	VariantInit(&VALUE);

	if (
		FAILED(IWbemClassObject_Get(ROW, L"ChassisTypes", 0, &VALUE, NULL,
			NULL)) ||
		!(VALUE.vt & VT_ARRAY) ||
		(VALUE.parray == NULL) ||
		FAILED(SafeArrayGetLBound(VALUE.parray, 1, &LOW)) ||
		FAILED(SafeArrayGetUBound(VALUE.parray, 1, &HIGH))
	)
	{
		VariantClear(&VALUE);
		return ;
	}

	/* PORTABLE, LAPTOP, NOTEBOOK, SUB NOTEBOOK, TABLET, CONVERTIBLE ... */
	for (AT = LOW; AT <= HIGH; AT++)
	{
		ONE = 0;

		if (SUCCEEDED(SafeArrayGetElement(VALUE.parray, &AT, &ONE)))
		{
			ONE &= 0XFFFF;

			if (
				(ONE == 8) || (ONE == 9) || (ONE == 10) || (ONE == 14) ||
				(ONE == 30) || (ONE == 31) || (ONE == 32)
			)
				SCAN->LAPTOP = 1;
		}
	}

	VariantClear(&VALUE);
}

static void
	LOCALFUNCTION__BATTERY(IWbemClassObject *ROW, void *DATA)
{
	(void)ROW;
	((S_SCAN *)DATA)->LAPTOP = 1;
}

/* WHAT THE PC'S OWN FIELDS GET FROM ONE ROW OF A CLASS */
typedef struct S_SCAN_PC
{
	char	*NAME;
	char	*BRAND;
	char	*MODEL;
	char	*USER;
	char	*SERIAL;
	char	*BIOS;
	char	*OS;
}	S_SCAN_PC;

static void
	LOCALFUNCTION__SYSTEM(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN_PC	*PC;

	PC = (S_SCAN_PC *)DATA;
	PC->NAME = WMI_TEXT(ROW, L"Name");
	PC->BRAND = WMI_TEXT(ROW, L"Manufacturer");
	PC->MODEL = WMI_TEXT(ROW, L"Model");
	PC->USER = WMI_TEXT(ROW, L"UserName");
}

static void
	LOCALFUNCTION__BIOS(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN_PC	*PC;

	PC = (S_SCAN_PC *)DATA;
	PC->SERIAL = WMI_TEXT(ROW, L"SerialNumber");
	PC->BIOS = WMI_TEXT(ROW, L"SMBIOSBIOSVersion");
}

static void
	LOCALFUNCTION__OS(IWbemClassObject *ROW, void *DATA)
{
	((S_SCAN_PC *)DATA)->OS = SYSTEM_TEXT(ROW);
}

/* THE START OF A CHILD: {"type": TYPE, "name": NAME, "fields": { */
static void
	LOCALFUNCTION__CHILD_BEGIN(
		S_SCAN *SCAN,
		const char *TYPE,
		const char *NAME
	)
{
	JSON_OBJECT_BEGIN(SCAN->JSON);
	JSON_KEY(SCAN->JSON, "type");
	JSON_STRING(SCAN->JSON, TYPE);
	JSON_KEY(SCAN->JSON, "name");
	JSON_STRING(SCAN->JSON, TEXT_OR(NAME, ""));
	JSON_KEY(SCAN->JSON, "fields");
	JSON_OBJECT_BEGIN(SCAN->JSON);
	SCAN->CHILDREN++;

	/* A PROGRAM SAYS WHICH ONE OF HOW MANY IT IS (LOCALFUNCTION__PROGRAMS) */
	if (strcmp(TYPE, "software") != 0)
		STEPS_ITEM(NAME, 0, 0);
}

static void
	LOCALFUNCTION__CHILD_END(S_SCAN *SCAN)
{
	JSON_OBJECT_END(SCAN->JSON);
	JSON_OBJECT_END(SCAN->JSON);
}

static void
	LOCALFUNCTION__CPU(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN	*SCAN;
	char	*MODEL;
	char	*MAKER;
	char	TEXT[64];

	SCAN = (S_SCAN *)DATA;
	MODEL = WMI_TEXT(ROW, L"Name");
	MAKER = WMI_TEXT(ROW, L"Manufacturer");
	LOCALFUNCTION__CHILD_BEGIN(SCAN, "cpu", MODEL);

	if (LOCALFUNCTION__HAS(MAKER, "Intel"))
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "brand", "Intel");
	else if (LOCALFUNCTION__HAS(MAKER, "AMD"))
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "brand", "AMD");
	else
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "brand", MAKER);

	LOCALFUNCTION__FIELD(SCAN->JSON, "model", MODEL);
	snprintf(
		TEXT,
		sizeof(TEXT),
		"%llu / %llu",
		WMI_NUMBER(ROW, L"NumberOfCores"),
		WMI_NUMBER(ROW, L"NumberOfLogicalProcessors")
	);
	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "cores", TEXT);
	snprintf(
		TEXT,
		sizeof(TEXT),
		"%.2f GHz",
		(double)WMI_NUMBER(ROW, L"MaxClockSpeed") / 1000.0
	);
	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "speed", TEXT);
	LOCALFUNCTION__FIELD(SCAN->JSON, "socket", WMI_TEXT(ROW,
		L"SocketDesignation"));
	LOCALFUNCTION__CHILD_END(SCAN);
	free(MAKER);
}

static void
	LOCALFUNCTION__RAM(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN				*SCAN;
	unsigned long long	KIND;
	char				TEXT[32];
	char				NAME[64];
	const char			*KIND_TEXT;

	SCAN = (S_SCAN *)DATA;
	LOCALFUNCTION__BYTES(WMI_NUMBER(ROW, L"Capacity"), 1, TEXT);
	KIND = WMI_NUMBER(ROW, L"SMBIOSMemoryType");
	KIND_TEXT = NULL;

	if (KIND == 20)
		KIND_TEXT = "DDR";
	else if (KIND == 21)
		KIND_TEXT = "DDR2";
	else if (KIND == 24)
		KIND_TEXT = "DDR3";
	else if (KIND == 26)
		KIND_TEXT = "DDR4";
	else if (KIND == 34)
		KIND_TEXT = "DDR5";
	else if (KIND == 30)
		KIND_TEXT = "LPDDR4";
	else if (KIND == 35)
		KIND_TEXT = "LPDDR5";

	snprintf(NAME, sizeof(NAME), "%s %s", TEXT, TEXT_OR(KIND_TEXT, "RAM"));
	LOCALFUNCTION__CHILD_BEGIN(SCAN, "ram", NAME);
	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "capacity", TEXT);
	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "kind", KIND_TEXT);

	if (WMI_NUMBER(ROW, L"Speed") > 0)
	{
		snprintf(TEXT, sizeof(TEXT), "%llu", WMI_NUMBER(ROW, L"Speed"));
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "speed", TEXT);
	}

	LOCALFUNCTION__FIELD(SCAN->JSON, "brand", WMI_TEXT(ROW, L"Manufacturer"));
	LOCALFUNCTION__FIELD(SCAN->JSON, "part", WMI_TEXT(ROW, L"PartNumber"));
	LOCALFUNCTION__FIELD(SCAN->JSON, "serial", WMI_TEXT(ROW, L"SerialNumber"));
	LOCALFUNCTION__FIELD(SCAN->JSON, "slot", WMI_TEXT(ROW, L"DeviceLocator"));
	LOCALFUNCTION__CHILD_END(SCAN);
}

/* HOW MANY RAM SLOTS THE BOARD HAS, AS ITS BIOS SAYS (Use 3: MAIN MEMORY) */
static void
	LOCALFUNCTION__RAM_SLOTS(IWbemClassObject *ROW, void *DATA)
{
	if (WMI_NUMBER(ROW, L"Use") == 3)
		((S_SCAN *)DATA)->RAM_SLOTS += (int)WMI_NUMBER(ROW, L"MemoryDevices");
}

static void
	LOCALFUNCTION__BOARD(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN	*SCAN;
	char	*MODEL;
	char	TEXT[16];

	SCAN = (S_SCAN *)DATA;
	MODEL = WMI_TEXT(ROW, L"Product");
	LOCALFUNCTION__CHILD_BEGIN(SCAN, "mainboard", MODEL);
	LOCALFUNCTION__FIELD(SCAN->JSON, "brand", WMI_TEXT(ROW, L"Manufacturer"));
	LOCALFUNCTION__FIELD(SCAN->JSON, "model", MODEL);
	LOCALFUNCTION__FIELD(SCAN->JSON, "serial", WMI_TEXT(ROW, L"SerialNumber"));

	if ((SCAN->RAM_SLOTS > 0) && (SCAN->RAM_SLOTS <= 64))
	{
		snprintf(TEXT, sizeof(TEXT), "%d", SCAN->RAM_SLOTS);
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "ram_slots", TEXT);
	}

	LOCALFUNCTION__CHILD_END(SCAN);
}

/* MSFT_PhysicalDisk: SSD OR HDD, AND THE BUS, BY THE DISK'S NUMBER */
static void
	LOCALFUNCTION__DISK_KIND(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN				*SCAN;
	char				*ID;
	unsigned long		NUMBER;

	SCAN = (S_SCAN *)DATA;
	ID = WMI_TEXT(ROW, L"DeviceId");

	if (ID == NULL)
		return ;

	NUMBER = strtoul(ID, NULL, 10);
	free(ID);

	if (NUMBER >= 64)
		return ;

	SCAN->DISK_KIND[NUMBER] = (unsigned long)WMI_NUMBER(ROW, L"MediaType");
	SCAN->DISK_BUS[NUMBER] = (unsigned long)WMI_NUMBER(ROW, L"BusType");
}

static void
	LOCALFUNCTION__DISK(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN				*SCAN;
	char				*MODEL;
	char				*MEDIA;
	char				*BUS;
	char				TEXT[32];
	char				NAME[160];
	const char			*KIND;
	unsigned long long	NUMBER;

	SCAN = (S_SCAN *)DATA;
	MEDIA = WMI_TEXT(ROW, L"MediaType");
	BUS = WMI_TEXT(ROW, L"InterfaceType");
	NUMBER = WMI_NUMBER(ROW, L"Index");

	/* USB STICKS AND CARD READERS ARE NOT DISKS OF THE PC */
	if (
		LOCALFUNCTION__HAS(MEDIA, "Removable") ||
		LOCALFUNCTION__HAS(BUS, "USB") ||
		(
			(NUMBER < 64) &&
			((SCAN->DISK_BUS[NUMBER] == 7) || (SCAN->DISK_BUS[NUMBER] == 12))
		)
	)
	{
		if (NUMBER < 64)
			DRIVES_DISK(
				&SCAN->DRIVES,
				ROW,
				SCAN->DISK_KIND[NUMBER],
				SCAN->DISK_BUS[NUMBER]
			);
		else
			DRIVES_DISK(&SCAN->DRIVES, ROW, 0, 0);

		free(MEDIA);
		free(BUS);
		return ;
	}

	KIND = NULL;

	if ((NUMBER < 64) && (SCAN->DISK_BUS[NUMBER] == 17))
		KIND = "NVMe SSD";
	else if ((NUMBER < 64) && (SCAN->DISK_KIND[NUMBER] == 4))
		KIND = "SSD";
	else if ((NUMBER < 64) && (SCAN->DISK_KIND[NUMBER] == 3))
		KIND = "HDD";

	MODEL = WMI_TEXT(ROW, L"Model");
	LOCALFUNCTION__BYTES(WMI_NUMBER(ROW, L"Size"), 1, TEXT);
	snprintf(NAME, sizeof(NAME), "%s %s", TEXT, TEXT_OR(MODEL, "disk"));
	LOCALFUNCTION__CHILD_BEGIN(SCAN, "disk", NAME);
	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "kind", KIND);
	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "capacity", TEXT);
	LOCALFUNCTION__FIELD(SCAN->JSON, "model", MODEL);
	LOCALFUNCTION__FIELD(SCAN->JSON, "serial", WMI_TEXT(ROW, L"SerialNumber"));
	LOCALFUNCTION__CHILD_END(SCAN);
	free(MEDIA);
	free(BUS);
}

static void
	LOCALFUNCTION__GPU(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN				*SCAN;
	char				*MODEL;
	char				TEXT[32];
	unsigned long long	MEMORY;

	SCAN = (S_SCAN *)DATA;
	MODEL = WMI_TEXT(ROW, L"Name");

	/* WHAT IS NOT A CARD: REMOTE DESKTOP, THE BASIC DRIVER, VIRTUAL ONES */
	if (
		(MODEL == NULL) ||
		LOCALFUNCTION__HAS(MODEL, "Basic Display") ||
		LOCALFUNCTION__HAS(MODEL, "Remote") ||
		LOCALFUNCTION__HAS(MODEL, "Virtual") ||
		LOCALFUNCTION__HAS(MODEL, "Mirror")
	)
	{
		free(MODEL);
		return ;
	}

	LOCALFUNCTION__CHILD_BEGIN(SCAN, "gpu", MODEL);
	LOCALFUNCTION__FIELD(SCAN->JSON, "brand", WMI_TEXT(ROW,
		L"AdapterCompatibility"));
	LOCALFUNCTION__FIELD(SCAN->JSON, "model", MODEL);
	MEMORY = WMI_NUMBER(ROW, L"AdapterRAM");

	if (MEMORY >= 0X10000000)
	{
		LOCALFUNCTION__BYTES(MEMORY, 1, TEXT);
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "memory", TEXT);
	}

	LOCALFUNCTION__CHILD_END(SCAN);
}

static void
	LOCALFUNCTION__NETWORK(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN	*SCAN;
	char	*MODEL;
	char	*MAC;
	char	*ADDRESS;
	int		DHCP;

	SCAN = (S_SCAN *)DATA;
	MODEL = WMI_TEXT(ROW, L"Description");

	/* VIRTUAL CARDS ARE NOT HARDWARE (TAILSCALE IS KEPT: IT IS USEFUL) */
	if (
		LOCALFUNCTION__HAS(MODEL, "Hyper-V") ||
		LOCALFUNCTION__HAS(MODEL, "VMware") ||
		LOCALFUNCTION__HAS(MODEL, "VirtualBox") ||
		LOCALFUNCTION__HAS(MODEL, "Loopback") ||
		LOCALFUNCTION__HAS(MODEL, "WAN Miniport")
	)
	{
		free(MODEL);
		return ;
	}

	MAC = WMI_TEXT(ROW, L"MACAddress");
	ADDRESS = WMI_LIST(ROW, L"IPAddress", 1);
	DHCP = WMI_NUMBER(ROW, L"DHCPEnabled") != 0;

	/* THE FIRST REAL ONE IS THE PC'S OWN ADDRESS */
	if (
		(SCAN->PC_IP[0] == '\0') &&
		(ADDRESS != NULL) &&
		!LOCALFUNCTION__HAS(MODEL, "Tailscale")
	)
	{
		snprintf(SCAN->PC_IP, sizeof(SCAN->PC_IP), "%s", ADDRESS);
		snprintf(SCAN->PC_MAC, sizeof(SCAN->PC_MAC), "%s", TEXT_OR(MAC, ""));

		if (DHCP)
			strcpy(SCAN->PC_MODE, "DHCP");
		else
			strcpy(SCAN->PC_MODE, "Static");
	}

	LOCALFUNCTION__CHILD_BEGIN(SCAN, "network_card", MODEL);
	LOCALFUNCTION__FIELD(SCAN->JSON, "mac", MAC);
	LOCALFUNCTION__FIELD(SCAN->JSON, "ip", ADDRESS);

	if (DHCP)
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "ip_mode", "DHCP");
	else
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "ip_mode", "Static");

	LOCALFUNCTION__FIELD(SCAN->JSON, "gateway", WMI_LIST(ROW,
		L"DefaultIPGateway", 1));
	LOCALFUNCTION__FIELD(SCAN->JSON, "dns", WMI_LIST(ROW,
		L"DNSServerSearchOrder", 0));
	LOCALFUNCTION__FIELD(SCAN->JSON, "model", MODEL);
	LOCALFUNCTION__CHILD_END(SCAN);
}

static void
	LOCALFUNCTION__SHARE(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN	*SCAN;
	char	*NAME;

	SCAN = (S_SCAN *)DATA;
	NAME = WMI_TEXT(ROW, L"Name");

	/* C$, ADMIN$, IPC$: WINDOWS' OWN */
	if ((NAME == NULL) || (NAME[strlen(NAME) - 1] == '$'))
	{
		free(NAME);
		return ;
	}

	LOCALFUNCTION__CHILD_BEGIN(SCAN, "share", NAME);
	LOCALFUNCTION__FIELD(SCAN->JSON, "share_name", NAME);
	LOCALFUNCTION__FIELD(SCAN->JSON, "path", WMI_TEXT(ROW, L"Path"));
	LOCALFUNCTION__CHILD_END(SCAN);
}

/* A TEXT VALUE OF A REGISTRY KEY, AS UTF-8 (A NEW TEXT, OR NULL) */
static char *
	LOCALFUNCTION__REG_TEXT(HKEY KEY, const WCHAR *NAME)
{
	WCHAR	VALUE[512];
	DWORD	SIZE;
	DWORD	TYPE;

	SIZE = sizeof(VALUE) - sizeof(WCHAR);

	if (
		(RegQueryValueExW(KEY, NAME, NULL, &TYPE, (BYTE *)VALUE, &SIZE) !=
			ERROR_SUCCESS) ||
		((TYPE != REG_SZ) && (TYPE != REG_EXPAND_SZ))
	)
		return (NULL);

	VALUE[SIZE / sizeof(WCHAR)] = L'\0';

	if (VALUE[0] == L'\0')
		return (NULL);

	return (WIDE_TO_UTF8(VALUE));
}

/* ************************** [v] PROGRAM ICONS [v] ************************* *\
 * O - A PROGRAM'S ICON: ITS "DisplayIcon" ("C:\APP\APP.EXE,0", AN .ico ...)
 * :.., DRAWN 32 X 32 ON BLACK AND ON WHITE: THE TWO GIVE ITS SEE-THROUGH,
 * :    SO AN OLD ICON WITH A MASK COMES OUT AS RIGHT AS A NEW ONE.
 * :
 * :.., THE PAGE GETS ITS PIXELS (RGBA, BASE64) IN THE "_icon" FIELD AND
 * :    MAKES A SMALL PNG OF THEM.
 *
 * NO ICON, OR ONE THAT CAN NOT BE READ: NO FIELD (THE TYPE'S PICTURE STAYS).
\* ************************** [v] PROGRAM ICONS [v] ************************* */
#define SCAN_ICON 32 /* PIXELS ON A SIDE */

/* BYTES AS BASE64, malloc()ED, OR NULL */
static char
	*LOCALFUNCTION__BASE64(const unsigned char *DATA, size_t SIZE)
{
	static const char	ABC[] =
		"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
	char				*TEXT;
	size_t				AT;
	size_t				END;

	TEXT = (char *)malloc((SIZE + 2) / 3 * 4 + 1);

	if (TEXT == NULL)
		return (NULL);

	END = 0;

	for (AT = 0; AT < SIZE; AT += 3)
	{
		const unsigned long	BITS = ((unsigned long)DATA[AT] << 16) |
			((AT + 1 < SIZE ? (unsigned long)DATA[AT + 1] : 0) << 8) |
			(AT + 2 < SIZE ? (unsigned long)DATA[AT + 2] : 0);

		TEXT[END++] = ABC[(BITS >> 18) & 63];
		TEXT[END++] = ABC[(BITS >> 12) & 63];

		if (AT + 1 < SIZE)
			TEXT[END++] = ABC[(BITS >> 6) & 63];
		else
			TEXT[END++] = '=';

		if (AT + 2 < SIZE)
			TEXT[END++] = ABC[BITS & 63];
		else
			TEXT[END++] = '=';
	}

	TEXT[END] = '\0';
	return (TEXT);
}

/* AN ICON DRAWN 32 X 32 ON A BACKGROUND (0 BLACK, 255 WHITE): BGRA, TOP DOWN */
static int
	LOCALFUNCTION__ICON_DRAW(HICON ICON, BYTE BACK, BYTE *PIXELS)
{
	BITMAPINFO	INFO;
	HDC			SCREEN;
	HDC			PAPER;
	HBITMAP		BITMAP;
	HGDIOBJ		OLD;
	void		*BITS;
	int			OK;

	memset(&INFO, 0, sizeof(INFO));
	INFO.bmiHeader.biSize = sizeof(INFO.bmiHeader);
	INFO.bmiHeader.biWidth = SCAN_ICON;
	INFO.bmiHeader.biHeight = -SCAN_ICON;
	INFO.bmiHeader.biPlanes = 1;
	INFO.bmiHeader.biBitCount = 32;
	INFO.bmiHeader.biCompression = BI_RGB;
	SCREEN = GetDC(NULL);
	PAPER = CreateCompatibleDC(SCREEN);
	BITS = NULL;
	BITMAP = CreateDIBSection(SCREEN, &INFO, DIB_RGB_COLORS, &BITS, NULL, 0);
	OK = 0;

	if ((PAPER != NULL) && (BITMAP != NULL) && (BITS != NULL))
	{
		OLD = SelectObject(PAPER, BITMAP);
		memset(BITS, BACK, SCAN_ICON * SCAN_ICON * 4);
		OK = DrawIconEx(PAPER, 0, 0, ICON, SCAN_ICON, SCAN_ICON, 0, NULL,
			DI_NORMAL) != 0;
		GdiFlush();
		memcpy(PIXELS, BITS, SCAN_ICON * SCAN_ICON * 4);
		SelectObject(PAPER, OLD);
	}

	if (BITMAP != NULL)
		DeleteObject(BITMAP);

	if (PAPER != NULL)
		DeleteDC(PAPER);

	ReleaseDC(NULL, SCREEN);
	return (OK);
}

/* WHERE A "DisplayIcon" POINTS: ITS FILE (%VARIABLES% FILLED IN) AND INDEX */
static int
	LOCALFUNCTION__ICON_PATH(HKEY KEY, WCHAR *PATH, DWORD CAP, int *INDEX)
{
	WCHAR	VALUE[MAX_PATH + 32];
	WCHAR	*COMMA;
	WCHAR	*FROM;
	DWORD	SIZE;
	DWORD	TYPE;
	size_t	LENGTH;

	SIZE = sizeof(VALUE) - sizeof(WCHAR);
	*INDEX = 0;

	if (
		(RegQueryValueExW(KEY, L"DisplayIcon", NULL, &TYPE, (BYTE *)VALUE,
			&SIZE) != ERROR_SUCCESS) ||
		((TYPE != REG_SZ) && (TYPE != REG_EXPAND_SZ))
	)
		return (0);

	VALUE[SIZE / sizeof(WCHAR)] = L'\0';
	COMMA = wcsrchr(VALUE, L',');

	/* ",0" OR ",-101" AT THE END: WHICH ICON IN THE FILE */
	if ((COMMA != NULL) && (wcschr(COMMA, L'\\') == NULL))
	{
		*INDEX = _wtoi(COMMA + 1);
		*COMMA = L'\0';
	}

	FROM = VALUE;

	while ((*FROM == L' ') || (*FROM == L'"'))
		++FROM;

	LENGTH = wcslen(FROM);

	while (
		(LENGTH > 0) &&
		((FROM[LENGTH - 1] == L'"') || (FROM[LENGTH - 1] == L' '))
	)
		FROM[--LENGTH] = L'\0';

	if (LENGTH == 0)
		return (0);

	return (ExpandEnvironmentStringsW(FROM, PATH, CAP) > 0);
}

/* THE "_icon" FIELD OF A PROGRAM, WHEN ITS ICON CAN BE READ */
static void
	LOCALFUNCTION__ICON(S_JSON *JSON, HKEY KEY)
{
	WCHAR	PATH[MAX_PATH];
	BYTE	*BLACK;
	BYTE	*WHITE;
	BYTE	*RGBA;
	HICON	ICON;
	char	*TEXT;
	int		INDEX;
	int		AT;

	if (!LOCALFUNCTION__ICON_PATH(KEY, PATH, MAX_PATH, &INDEX))
		return ;

	ICON = NULL;

	if ((ExtractIconExW(PATH, INDEX, &ICON, NULL, 1) == 0) || (ICON == NULL))
		return ;

	BLACK = (BYTE *)malloc(SCAN_ICON * SCAN_ICON * 4 * 3);

	if (BLACK == NULL)
	{
		DestroyIcon(ICON);
		return ;
	}

	WHITE = BLACK + SCAN_ICON * SCAN_ICON * 4;
	RGBA = WHITE + SCAN_ICON * SCAN_ICON * 4;

	if (
		LOCALFUNCTION__ICON_DRAW(ICON, 0, BLACK) &&
		LOCALFUNCTION__ICON_DRAW(ICON, 255, WHITE)
	)
	{
		/*
		 * ON BLACK A PIXEL IS C x A; ON WHITE C x A + 255 x (1 - A): THEIR
		 * DIFFERENCE GIVES A, AND C COMES BACK FROM THE BLACK ONE.
		 */
		for (AT = 0; AT < SCAN_ICON * SCAN_ICON; ++AT)
		{
			const int	ALPHA = 255 - (
				(int)WHITE[AT * 4 + 1] - (int)BLACK[AT * 4 + 1]
			);
			int			PART;

			for (PART = 0; PART < 3; ++PART)
			{
				int	VALUE;

				VALUE = 0;

				if (ALPHA > 0)
					VALUE = (int)BLACK[AT * 4 + (2 - PART)] * 255 / ALPHA;

				if (VALUE > 255)
					VALUE = 255;

				RGBA[AT * 4 + PART] = (BYTE)VALUE;
			}

			if (ALPHA < 0)
				RGBA[AT * 4 + 3] = 0;
			else if (ALPHA > 255)
				RGBA[AT * 4 + 3] = 255;
			else
				RGBA[AT * 4 + 3] = (BYTE)ALPHA;
		}

		TEXT = LOCALFUNCTION__BASE64(RGBA, SCAN_ICON * SCAN_ICON * 4);
		LOCALFUNCTION__FIELD(JSON, "_icon", TEXT);
	}

	free(BLACK);
	DestroyIcon(ICON);
}
/* ************************** [^] PROGRAM ICONS [^] ************************* */

/*
 * THE PROGRAMS: EVERY "Uninstall" KEY (64 BIT, 32 BIT AND THE USER'S OWN),
 * WITHOUT WINDOWS' PARTS, UPDATES AND THE SAME NAME TWICE.
 */
static void
	LOCALFUNCTION__PROGRAMS(S_SCAN *SCAN)
{
	static const WCHAR	*PATH =
		L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall";
	HKEY				ROOTS[3];
	REGSAM				VIEWS[3];
	HKEY				LIST;
	HKEY				ONE;
	WCHAR				NAME[256];
	DWORD				NAME_SIZE;
	DWORD				INDEX;
	DWORD				VALUE;
	DWORD				SIZE;
	char				*SEEN;
	char				*TITLE;
	char				*RELEASE;
	size_t				SEEN_SIZE;
	int					ROOT;
	int					AT;
	int					OF;

	ROOTS[0] = HKEY_LOCAL_MACHINE;
	VIEWS[0] = KEY_WOW64_64KEY;
	ROOTS[1] = HKEY_LOCAL_MACHINE;
	VIEWS[1] = KEY_WOW64_32KEY;
	ROOTS[2] = HKEY_CURRENT_USER;
	VIEWS[2] = 0;
	SEEN = (char *)calloc(1, 1);
	SEEN_SIZE = 1;
	AT = 0;
	OF = 0;

	/* HOW MANY ENTRIES THERE ARE IN ALL, FOR THE PAGE'S BAR */
	for (ROOT = 0; ROOT < 3; ROOT++)
		if (
			RegOpenKeyExW(ROOTS[ROOT], PATH, 0, KEY_READ | VIEWS[ROOT],
				&LIST) == ERROR_SUCCESS
		)
		{
			SIZE = 0;
			RegQueryInfoKeyW(LIST, NULL, NULL, NULL, &SIZE, NULL, NULL, NULL,
				NULL, NULL, NULL, NULL);
			OF += (int)SIZE;
			RegCloseKey(LIST);
		}

	for (ROOT = 0; (ROOT < 3) && (SEEN != NULL); ROOT++)
	{
		if (
			RegOpenKeyExW(ROOTS[ROOT], PATH, 0, KEY_READ | VIEWS[ROOT],
				&LIST) != ERROR_SUCCESS
		)
			continue ;

		for (INDEX = 0; SCAN->CHILDREN < SCAN_MAX_CHILDREN; INDEX++)
		{
			NAME_SIZE = 256;

			if (
				RegEnumKeyExW(LIST, INDEX, NAME, &NAME_SIZE, NULL, NULL, NULL,
					NULL) != ERROR_SUCCESS
			)
				break ;

			AT++;

			if (
				RegOpenKeyExW(LIST, NAME, 0, KEY_READ | VIEWS[ROOT], &ONE) !=
				ERROR_SUCCESS
			)
				continue ;

			VALUE = 0;
			SIZE = sizeof(VALUE);
			RegQueryValueExW(ONE, L"SystemComponent", NULL, NULL,
				(BYTE *)&VALUE, &SIZE);
			TITLE = LOCALFUNCTION__REG_TEXT(ONE, L"DisplayName");
			STEPS_ITEM(TITLE, AT, OF);
			RELEASE = LOCALFUNCTION__REG_TEXT(ONE, L"ReleaseType");

			if (
				(TITLE != NULL) &&
				(VALUE == 0) &&
				(RELEASE == NULL) &&
				(RegQueryValueExW(ONE, L"ParentKeyName", NULL, NULL, NULL,
					NULL) != ERROR_SUCCESS) &&
				!LOCALFUNCTION__HAS(TITLE, "Update for") &&
				!LOCALFUNCTION__HAS(TITLE, "Security Update") &&
				!LOCALFUNCTION__HAS(TITLE, "Hotfix")
			)
			{
				char	*KEY_TEXT;

				/* "\nNAME\n" IN SEEN: THE SAME PROGRAM ONLY ONCE */
				KEY_TEXT = (char *)malloc(strlen(TITLE) + 3);

				if (KEY_TEXT != NULL)
				{
					snprintf(KEY_TEXT, strlen(TITLE) + 3, "\n%s\n", TITLE);

					if (strstr(SEEN, KEY_TEXT) == NULL)
					{
						SEEN = (char *)realloc(SEEN, SEEN_SIZE +
							strlen(KEY_TEXT));

						if (SEEN != NULL)
						{
							strcat(SEEN, KEY_TEXT);
							SEEN_SIZE += strlen(KEY_TEXT);
							LOCALFUNCTION__CHILD_BEGIN(SCAN, "software",
								TITLE);
							LOCALFUNCTION__FIELD(SCAN->JSON, "version",
								LOCALFUNCTION__REG_TEXT(ONE,
									L"DisplayVersion"));
							LOCALFUNCTION__FIELD(SCAN->JSON, "publisher",
								LOCALFUNCTION__REG_TEXT(ONE, L"Publisher"));
							LOCALFUNCTION__ICON(SCAN->JSON, ONE);
							LOCALFUNCTION__CHILD_END(SCAN);
						}
					}

					free(KEY_TEXT);
				}
			}

			free(TITLE);
			free(RELEASE);
			RegCloseKey(ONE);
		}

		RegCloseKey(LIST);
	}

	free(SEEN);
}

/* THE LOADING LIST SAYS WHAT WAS FOUND: "6 USB-A, 1 HDMI" */
static void
	LOCALFUNCTION__SOCKETS_SAY(const S_PORTS *PORTS)
{
	static const char	*NAMES[PORTS_KINDS] = {
		"USB-A", "USB-C", "Ethernet", "VGA", "HDMI", "DisplayPort", "DVI",
		"RS-232", "Audio", "RJ11"
	};
	char				TEXT[256];
	size_t				USED;
	int					AT;

	TEXT[0] = '\0';

	for (AT = 0; AT < PORTS_KINDS; AT++)
	{
		if (PORTS->COUNT[AT] <= 0)
			continue ;

		USED = strlen(TEXT);

		if (USED > 0)
			snprintf(TEXT + USED, sizeof(TEXT) - USED, ", ");

		USED = strlen(TEXT);

		/* ONLY THE MOST THERE COULD BE: THE PAGE DECIDES HOW MANY */
		if (
			(strcmp(PORTS->FROM[AT], "chip") == 0) ||
			(strcmp(PORTS->FROM[AT], "some") == 0)
		)
			snprintf(TEXT + USED, sizeof(TEXT) - USED, "%s", NAMES[AT]);
		else
			snprintf(
				TEXT + USED,
				sizeof(TEXT) - USED,
				"%d %s",
				PORTS->COUNT[AT],
				NAMES[AT]
			);
	}

	STEPS_ITEM(TEXT, 0, 0);
}

/*
 * HOW MANY OF EACH SOCKET THE PC HAS. THE MONITORS WERE READ BEFORE THIS: A
 * SOCKET ONE OF THEM IS IN IS THERE FOR SURE.
 */
static void
	LOCALFUNCTION__SOCKETS_FIND(S_SCAN *SCAN)
{
	int			IN_USE[PORTS_KINDS];
	const char	*CONNECTION;
	int			AT;

	memset(IN_USE, 0, sizeof(IN_USE));

	for (AT = 0; AT < SCAN->MONITOR_COUNT; AT++)
	{
		CONNECTION = SCAN->MONITORS[AT].CONNECTION;

		if (strcmp(CONNECTION, "VGA") == 0)
			IN_USE[PORTS_VGA]++;
		else if (strcmp(CONNECTION, "DVI") == 0)
			IN_USE[PORTS_DVI]++;
		else if (strcmp(CONNECTION, "HDMI") == 0)
			IN_USE[PORTS_HDMI]++;
		else if (strcmp(CONNECTION, "DisplayPort") == 0)
			IN_USE[PORTS_DP]++;
	}

	PORTS_FIND(IN_USE, SCAN->LAPTOP, &SCAN->PORTS);
	LOCALFUNCTION__SOCKETS_SAY(&SCAN->PORTS);
}

/*
 * "sockets": [{connector, count, from}] (0: IT HAS NONE; NOT THERE: NOT KNOWN;
 * from "chip" AND "some": COUNT IS ONLY THE MOST THERE COULD BE, least OF THEM
 * ARE THERE FOR SURE),
 * AND "sockets_seen": WHAT EACH SOURCE SAID, FOR WHEN A NUMBER IS WRONG.
 */
static void
	LOCALFUNCTION__SOCKETS(S_SCAN *SCAN)
{
	int	AT;

	JSON_KEY(SCAN->JSON, "sockets");
	JSON_ARRAY_BEGIN(SCAN->JSON);

	for (AT = 0; AT < PORTS_KINDS; AT++)
	{
		if (SCAN->PORTS.COUNT[AT] < 0)
			continue ;

		JSON_OBJECT_BEGIN(SCAN->JSON);
		JSON_KEY(SCAN->JSON, "connector");
		JSON_STRING(SCAN->JSON, G_PORTS_NAMES[AT]);
		JSON_KEY(SCAN->JSON, "count");
		JSON_INT(SCAN->JSON, SCAN->PORTS.COUNT[AT]);
		JSON_KEY(SCAN->JSON, "from");
		JSON_STRING(SCAN->JSON, SCAN->PORTS.FROM[AT]);

		if (AT == PORTS_USB_A)
		{
			JSON_KEY(SCAN->JSON, "least");
			JSON_INT(SCAN->JSON, SCAN->PORTS.USB_LEAST);
		}

		JSON_OBJECT_END(SCAN->JSON);
	}

	JSON_ARRAY_END(SCAN->JSON);
	JSON_KEY(SCAN->JSON, "sockets_seen");
	JSON_STRING(SCAN->JSON, SCAN->PORTS.NOTES);
}

/* A DRIVE'S FIELDS. ITS NAME: WHAT SOMEONE CALLED IT, ELSE SIZE AND MODEL */
static void
	LOCALFUNCTION__DRIVE_FIELDS(S_SCAN *SCAN, const S_DRIVE *ONE)
{
	char	TEXT[32];

	if (strcmp(ONE->TYPE, "card_reader") == 0)
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "cards", ONE->KIND);
	else
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "kind", ONE->KIND);

	if (ONE->BYTES > 0)
	{
		LOCALFUNCTION__BYTES(ONE->BYTES, 1, TEXT);
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "capacity", TEXT);
	}

	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "brand", ONE->BRAND);
	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "model", ONE->MODEL);
	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "serial", ONE->SERIAL);
	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "label", ONE->LABEL);
}

static void
	LOCALFUNCTION__DRIVE_NAME(const S_DRIVE *ONE, char *NAME, size_t SIZE)
{
	char	TEXT[32];

	TEXT[0] = '\0';

	if (ONE->BYTES > 0)
		LOCALFUNCTION__BYTES(ONE->BYTES, 1, TEXT);

	if (ONE->LABEL[0] != '\0')
		snprintf(NAME, SIZE, "%s", ONE->LABEL);
	else if (ONE->BYTES > 0)
		snprintf(NAME, SIZE, "%s %s", TEXT, ONE->MODEL);
	else
		snprintf(NAME, SIZE, "%s", ONE->MODEL);
}

/* THE DRIVES THAT ARE PART OF THE PC, AMONG ITS CHILDREN */
static void
	LOCALFUNCTION__DRIVES_INSIDE_IT(S_SCAN *SCAN)
{
	const S_DRIVE	*ONE;
	char			NAME[200];
	int				AT;

	for (AT = 0; AT < SCAN->DRIVES.COUNT; AT++)
	{
		ONE = &SCAN->DRIVES.LIST[AT];

		if (!ONE->INSIDE)
			continue ;

		LOCALFUNCTION__DRIVE_NAME(ONE, NAME, sizeof(NAME));
		LOCALFUNCTION__CHILD_BEGIN(SCAN, ONE->TYPE, NAME);
		LOCALFUNCTION__DRIVE_FIELDS(SCAN, ONE);
		LOCALFUNCTION__CHILD_END(SCAN);
	}
}

/* THE ONES THAT WERE PLUGGED IN: OBJECTS OF THEIR OWN */
static void
	LOCALFUNCTION__SCAN_DRIVES(S_SCAN *SCAN)
{
	const S_DRIVE	*ONE;
	char			NAME[200];
	int				AT;

	for (AT = 0; AT < SCAN->DRIVES.COUNT; AT++)
	{
		ONE = &SCAN->DRIVES.LIST[AT];

		if (ONE->INSIDE)
			continue ;

		LOCALFUNCTION__DRIVE_NAME(ONE, NAME, sizeof(NAME));
		JSON_OBJECT_BEGIN(SCAN->JSON);
		JSON_KEY(SCAN->JSON, "type");
		JSON_STRING(SCAN->JSON, ONE->TYPE);
		JSON_KEY(SCAN->JSON, "name");
		JSON_STRING(SCAN->JSON, NAME);
		JSON_KEY(SCAN->JSON, "check");
		JSON_BOOL(SCAN->JSON, ONE->CHECK);
		JSON_KEY(SCAN->JSON, "fields");
		JSON_OBJECT_BEGIN(SCAN->JSON);
		LOCALFUNCTION__DRIVE_FIELDS(SCAN, ONE);
		JSON_OBJECT_END(SCAN->JSON);
		JSON_OBJECT_END(SCAN->JSON);
	}
}

/* THE PC AS ONE ITEM, WITH EVERYTHING INSIDE IT */
static void
	LOCALFUNCTION__SCAN_PC(S_SCAN *SCAN)
{
	S_SCAN_PC	PC;
	S_JSON		*JSON;
	const char	*USER;
	int			AT;
	int			EMMC;

	memset(&PC, 0, sizeof(PC));
	JSON = SCAN->JSON;
	STEPS_BEGIN("pc");
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT ChassisTypes FROM "
		L"Win32_SystemEnclosure", &LOCALFUNCTION__CHASSIS, SCAN);
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT Name FROM Win32_Battery",
		&LOCALFUNCTION__BATTERY, SCAN);
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT Name, Manufacturer, Model, UserName "
		L"FROM Win32_ComputerSystem", &LOCALFUNCTION__SYSTEM, &PC);
	STEPS_ITEM(PC.MODEL, 0, 0);
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT SerialNumber, SMBIOSBIOSVersion FROM "
		L"Win32_BIOS", &LOCALFUNCTION__BIOS, &PC);
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT Caption, Version, OSArchitecture, "
		L"ServicePackMajorVersion FROM Win32_OperatingSystem",
		&LOCALFUNCTION__OS, &PC);
	WMI_QUERY(L"ROOT\\Microsoft\\Windows\\Storage", L"SELECT DeviceId, "
		L"MediaType, BusType FROM MSFT_PhysicalDisk",
		&LOCALFUNCTION__DISK_KIND, SCAN);
	STEPS_BEGIN("ports");
	LOCALFUNCTION__SOCKETS_FIND(SCAN);
	SCAN->DRIVES.PORTS = &SCAN->PORTS;
	SCAN->DRIVES.LAPTOP = SCAN->LAPTOP;
	JSON_OBJECT_BEGIN(JSON);
	JSON_KEY(JSON, "type");

	if (SCAN->LAPTOP)
		JSON_STRING(JSON, "laptop");
	else
		JSON_STRING(JSON, "desktop_pc");

	JSON_KEY(JSON, "name");
	JSON_STRING(JSON, TEXT_OR(PC.NAME, "PC"));
	JSON_KEY(JSON, "check");
	JSON_BOOL(JSON, 1);

	/* THE PERSON FIELD IS A PROJECT'S OBJECT: THE USER GOES IN THE NOTE */
	USER = NULL;

	if (PC.USER != NULL)
	{
		USER = strrchr(PC.USER, '\\');

		if (USER == NULL)
			USER = PC.USER;
		else
			USER++;

		JSON_KEY(JSON, "note");
		JSON_STRING(JSON, PC.USER);
	}

	JSON_KEY(JSON, "children");
	JSON_ARRAY_BEGIN(JSON);
	STEPS_BEGIN("parts");
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT * FROM Win32_Processor",
		&LOCALFUNCTION__CPU, SCAN);
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT * FROM Win32_PhysicalMemory",
		&LOCALFUNCTION__RAM, SCAN);
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT * FROM Win32_PhysicalMemoryArray",
		&LOCALFUNCTION__RAM_SLOTS, SCAN);
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT * FROM Win32_BaseBoard",
		&LOCALFUNCTION__BOARD, SCAN);
	STEPS_BEGIN("disks");
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT * FROM Win32_DiskDrive",
		&LOCALFUNCTION__DISK, SCAN);
	EMMC = 0;

	for (AT = 0; AT < 64; AT++)
		if (SCAN->DISK_BUS[AT] == 13)
			EMMC = 1;

	DRIVES_FIND(&SCAN->DRIVES, EMMC);
	LOCALFUNCTION__DRIVES_INSIDE_IT(SCAN);
	STEPS_BEGIN("graphics");
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT * FROM Win32_VideoController",
		&LOCALFUNCTION__GPU, SCAN);
	STEPS_BEGIN("network");
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT * FROM "
		L"Win32_NetworkAdapterConfiguration WHERE IPEnabled = TRUE",
		&LOCALFUNCTION__NETWORK, SCAN);
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT Name, Path FROM Win32_Share "
		L"WHERE Type = 0", &LOCALFUNCTION__SHARE, SCAN);
	STEPS_BEGIN("programs");
	LOCALFUNCTION__PROGRAMS(SCAN);
	JSON_ARRAY_END(JSON);
	JSON_KEY(JSON, "fields");
	JSON_OBJECT_BEGIN(JSON);
	LOCALFUNCTION__FIELD_TEXT(JSON, "hostname", PC.NAME);
	LOCALFUNCTION__FIELD_TEXT(JSON, "ip", SCAN->PC_IP);
	LOCALFUNCTION__FIELD_TEXT(JSON, "ip_mode", SCAN->PC_MODE);
	LOCALFUNCTION__FIELD_TEXT(JSON, "mac", SCAN->PC_MAC);
	LOCALFUNCTION__FIELD_TEXT(JSON, "brand", PC.BRAND);
	LOCALFUNCTION__FIELD_TEXT(JSON, "model", PC.MODEL);
	LOCALFUNCTION__FIELD_TEXT(JSON, "serial", PC.SERIAL);
	LOCALFUNCTION__FIELD_TEXT(JSON, "os", PC.OS);
	LOCALFUNCTION__FIELD_TEXT(JSON, "windows_user", USER);
	JSON_OBJECT_END(JSON);
	LOCALFUNCTION__SOCKETS(SCAN);
	JSON_OBJECT_END(JSON);
	free(PC.NAME);
	free(PC.BRAND);
	free(PC.MODEL);
	free(PC.USER);
	free(PC.SERIAL);
	free(PC.BIOS);
	free(PC.OS);
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                          THE PC                          |  //\\  */
/* '""""' #==========================================================# '""""' */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                         MONITORS                         |  \\//  */
/*   \/   #==========================================================#   \/   */
/* THE MONITOR OF AN INSTANCE NAME, A NEW ONE WHEN IT IS NOT THERE YET */
static S_SCAN_MONITOR *
	LOCALFUNCTION__MONITOR_OF(S_SCAN *SCAN, IWbemClassObject *ROW)
{
	char	*INSTANCE;
	int		AT;

	INSTANCE = WMI_TEXT(ROW, L"InstanceName");

	if (INSTANCE == NULL)
		return (NULL);

	for (AT = 0; AT < SCAN->MONITOR_COUNT; AT++)
	{
		if (strcmp(SCAN->MONITORS[AT].INSTANCE, INSTANCE) == 0)
		{
			free(INSTANCE);
			return (&SCAN->MONITORS[AT]);
		}
	}

	if (SCAN->MONITOR_COUNT >= SCAN_MAX_MONITORS)
	{
		free(INSTANCE);
		return (NULL);
	}

	AT = SCAN->MONITOR_COUNT++;
	memset(&SCAN->MONITORS[AT], 0, sizeof(S_SCAN_MONITOR));
	snprintf(
		SCAN->MONITORS[AT].INSTANCE,
		sizeof(SCAN->MONITORS[AT].INSTANCE),
		"%s",
		INSTANCE
	);
	free(INSTANCE);
	return (&SCAN->MONITORS[AT]);
}

static void
	LOCALFUNCTION__MONITOR_ID(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN_MONITOR	*ONE;
	char			*TEXT;

	ONE = LOCALFUNCTION__MONITOR_OF((S_SCAN *)DATA, ROW);

	if (ONE == NULL)
		return ;

	TEXT = WMI_LIST(ROW, L"ManufacturerName", 0);
	snprintf(ONE->MAKER, sizeof(ONE->MAKER), "%s",
		LOCALFUNCTION__MONITOR_MAKER(TEXT_OR(TEXT, "")));
	free(TEXT);
	TEXT = WMI_LIST(ROW, L"UserFriendlyName", 0);
	snprintf(ONE->MODEL, sizeof(ONE->MODEL), "%s", TEXT_OR(TEXT, ""));
	free(TEXT);
	TEXT = WMI_LIST(ROW, L"SerialNumberID", 0);
	snprintf(ONE->SERIAL, sizeof(ONE->SERIAL), "%s", TEXT_OR(TEXT, ""));
	free(TEXT);

	if (WMI_NUMBER(ROW, L"YearOfManufacture") > 1990)
		snprintf(ONE->YEAR, sizeof(ONE->YEAR), "%llu",
			WMI_NUMBER(ROW, L"YearOfManufacture"));
}

static void
	LOCALFUNCTION__MONITOR_SIZE(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN_MONITOR	*ONE;
	double			WIDE;
	double			HIGH;

	ONE = LOCALFUNCTION__MONITOR_OF((S_SCAN *)DATA, ROW);

	if (ONE == NULL)
		return ;

	WIDE = (double)WMI_NUMBER(ROW, L"MaxHorizontalImageSize");
	HIGH = (double)WMI_NUMBER(ROW, L"MaxVerticalImageSize");

	if ((WIDE > 0) && (HIGH > 0))
		ONE->INCHES = (int)(sqrt(WIDE * WIDE + HIGH * HIGH) / 2.54 + 0.5);
}

/*
 * A MONITOR'S OWN RESOLUTION: ITS EDID IS IN THE REGISTRY UNDER ITS
 * INSTANCE NAME ("DISPLAY\DELA0FA\5&...&UID4352_0", WITHOUT "_0"). THE
 * FIRST DETAILED TIMING (BYTE 54) IS ITS BEST MODE: WIDTH IN BYTES 56 AND
 * 58, HEIGHT IN 59 AND 61.
 */
static void
	LOCALFUNCTION__MONITOR_PIXELS(S_SCAN_MONITOR *ONE)
{
	WCHAR	PATH[400];
	WCHAR	INSTANCE[256];
	BYTE	EDID[256];
	WCHAR	*CUT;
	HKEY	KEY;
	DWORD	SIZE;

	if (
		MultiByteToWideChar(CP_UTF8, 0, ONE->INSTANCE, -1, INSTANCE, 256) ==
		0
	)
		return ;

	CUT = wcsrchr(INSTANCE, L'_');

	if (CUT != NULL)
		*CUT = L'\0';

	_snwprintf(
		PATH,
		400,
		L"SYSTEM\\CurrentControlSet\\Enum\\%ls\\Device Parameters",
		INSTANCE
	);
	PATH[399] = L'\0';

	if (
		RegOpenKeyExW(HKEY_LOCAL_MACHINE, PATH, 0, KEY_READ, &KEY) !=
		ERROR_SUCCESS
	)
		return ;

	SIZE = sizeof(EDID);

	if (
		(RegQueryValueExW(KEY, L"EDID", NULL, NULL, EDID, &SIZE) ==
			ERROR_SUCCESS) &&
		(SIZE >= 128)
	)
	{
		ONE->WIDTH = EDID[56] | ((EDID[58] & 0XF0) << 4);
		ONE->HEIGHT = EDID[59] | ((EDID[61] & 0XF0) << 4);
	}

	RegCloseKey(KEY);
}

static void
	LOCALFUNCTION__MONITOR_LINK(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN_MONITOR		*ONE;
	unsigned long long	KIND;

	ONE = LOCALFUNCTION__MONITOR_OF((S_SCAN *)DATA, ROW);

	if (ONE == NULL)
		return ;

	KIND = WMI_NUMBER(ROW, L"VideoOutputTechnology");

	if (KIND == 0)
		strcpy(ONE->CONNECTION, "VGA");
	else if (KIND == 4)
		strcpy(ONE->CONNECTION, "DVI");
	else if (KIND == 5)
		strcpy(ONE->CONNECTION, "HDMI");
	else if ((KIND == 10) || (KIND == 11))
		strcpy(ONE->CONNECTION, "DisplayPort");
	else if ((KIND == 0X80000000) || (KIND == 13) || (KIND == 16))
		ONE->INTERNAL = 1; /* A LAPTOP'S OWN SCREEN */
}

/* THE MONITORS INTO SCAN; NOTHING IS WRITTEN YET (THE PC COMES FIRST) */
static void
	LOCALFUNCTION__READ_MONITORS(S_SCAN *SCAN)
{
	WMI_QUERY(L"ROOT\\WMI", L"SELECT * FROM WmiMonitorID",
		&LOCALFUNCTION__MONITOR_ID, SCAN);
	WMI_QUERY(L"ROOT\\WMI", L"SELECT * FROM WmiMonitorBasicDisplayParams",
		&LOCALFUNCTION__MONITOR_SIZE, SCAN);
	WMI_QUERY(L"ROOT\\WMI", L"SELECT * FROM WmiMonitorConnectionParams",
		&LOCALFUNCTION__MONITOR_LINK, SCAN);
}

static void
	LOCALFUNCTION__SCAN_MONITORS(S_SCAN *SCAN)
{
	S_SCAN_MONITOR	*ONE;
	char			NAME[200];
	char			TEXT[16];
	int				AT;

	for (AT = 0; AT < SCAN->MONITOR_COUNT; AT++)
	{
		ONE = &SCAN->MONITORS[AT];

		if (ONE->INTERNAL || (ONE->MODEL[0] == '\0' && ONE->MAKER[0] == '\0'))
			continue ;

		snprintf(NAME, sizeof(NAME), "%s %s", ONE->MAKER, ONE->MODEL);
		JSON_OBJECT_BEGIN(SCAN->JSON);
		JSON_KEY(SCAN->JSON, "type");
		JSON_STRING(SCAN->JSON, "monitor");
		JSON_KEY(SCAN->JSON, "name");
		JSON_STRING(SCAN->JSON, NAME);
		JSON_KEY(SCAN->JSON, "check");
		JSON_BOOL(SCAN->JSON, 1);
		JSON_KEY(SCAN->JSON, "fields");
		JSON_OBJECT_BEGIN(SCAN->JSON);
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "brand", ONE->MAKER);
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "model", ONE->MODEL);
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "serial", ONE->SERIAL);

		/* ITS SIZE IN PIXELS ("1920 x 1080"), FROM ITS EDID */
		LOCALFUNCTION__MONITOR_PIXELS(ONE);

		if ((ONE->WIDTH > 0) && (ONE->HEIGHT > 0))
		{
			snprintf(TEXT, sizeof(TEXT), "%d x %d", ONE->WIDTH, ONE->HEIGHT);
			LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "size", TEXT);
		}

		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "made", ONE->YEAR);
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "connection", ONE->CONNECTION);
		JSON_OBJECT_END(SCAN->JSON);
		JSON_OBJECT_END(SCAN->JSON);
	}
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                         MONITORS                         |  //\\  */
/* '""""' #==========================================================# '""""' */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                    KEYBOARDS AND MICE                    |  \\//  */
/*   \/   #==========================================================#   \/   */
/*
 * THE NAME A USB DEVICE GIVES ITSELF ("USB Receiver", "Logitech USB
 * Keyboard"), BY ITS "VVVV:PPPP". NAME IS EMPTY WHEN IT IS NOT FOUND.
 */
static void
	LOCALFUNCTION__USB_NAME(const char *ID, char *NAME, size_t SIZE)
{
	HDEVINFO			LIST;
	SP_DEVINFO_DATA		ONE;
	WCHAR				HARDWARE[512];
	WCHAR				TEXT[256];
	WCHAR				WANTED[40];
	DEVPROPTYPE			TYPE;
	DWORD				AT;
	unsigned			VENDOR;
	unsigned			PRODUCT;
	T_SCAN_GET_PROPERTY	GET_PROPERTY;

	NAME[0] = '\0';
	GET_PROPERTY = LOCALFUNCTION__GET_PROPERTY();

	if ((GET_PROPERTY == NULL) || (sscanf(ID, "%x:%x", &VENDOR, &PRODUCT) != 2))
		return ;

	swprintf(WANTED, 40, L"USB\\VID_%04X&PID_%04X", VENDOR, PRODUCT);
	LIST = SetupDiGetClassDevsW(NULL, L"USB", NULL,
		DIGCF_ALLCLASSES | DIGCF_PRESENT);

	if (LIST == INVALID_HANDLE_VALUE)
		return ;

	ONE.cbSize = sizeof(ONE);

	for (AT = 0; SetupDiEnumDeviceInfo(LIST, AT, &ONE); AT++)
	{
		if (
			!SetupDiGetDeviceRegistryPropertyW(LIST, &ONE, SPDRP_HARDWAREID,
				NULL, (BYTE *)HARDWARE, sizeof(HARDWARE) - 4, NULL) ||
			(_wcsnicmp(HARDWARE, WANTED, wcslen(WANTED)) != 0) ||
			(
				(HARDWARE[wcslen(WANTED)] != L'\0') &&
				(HARDWARE[wcslen(WANTED)] != L'&')
			)
		)
			continue ;

		/* THE WHOLE DEVICE (NOT ONE OF ITS "&MI_00" PARTS) SAYS ITS NAME */
		if (
			GET_PROPERTY(
				LIST,
				&ONE,
				&G_SCAN_BUS_NAME,
				&TYPE,
				(BYTE *)TEXT,
				sizeof(TEXT) - 2,
				NULL,
				0
			) &&
			(TEXT[0] != L'\0')
		)
		{
			char	*UTF8;

			UTF8 = WIDE_TO_UTF8(TEXT);
			snprintf(NAME, SIZE, "%s", TEXT_OR(UTF8, ""));
			free(UTF8);
			break ;
		}
	}

	SetupDiDestroyDeviceInfoList(LIST);
}

/* ONE KEYBOARD OR POINTING DEVICE ROW: KEPT BY ITS VENDOR AND PRODUCT */
static void
	LOCALFUNCTION__INPUT(S_SCAN *SCAN, IWbemClassObject *ROW, int KEYBOARD)
{
	S_SCAN_INPUT	*ONE;
	char			*DEVICE;
	char			ID[24];
	char			CONNECTION[16];
	const char		*AT;
	unsigned		VENDOR;
	unsigned		PRODUCT;
	int				INDEX;

	DEVICE = WMI_TEXT(ROW, L"PNPDeviceID");

	if (DEVICE == NULL)
		return ;

	ID[0] = '\0';
	strcpy(CONNECTION, "USB");
	AT = strstr(DEVICE, "VID_");

	/* REMOTE DESKTOP'S AND OTHER MADE-UP ONES, AND A LAPTOP'S OWN */
	if (
		(_strnicmp(DEVICE, "ROOT\\", 5) == 0) ||
		(SCAN->LAPTOP && (_strnicmp(DEVICE, "ACPI\\", 5) == 0))
	)
	{
		free(DEVICE);
		return ;
	}

	if ((AT != NULL) && (sscanf(AT, "VID_%x&PID_%x", &VENDOR, &PRODUCT) == 2))
		snprintf(ID, sizeof(ID), "%04X:%04X", VENDOR, PRODUCT);
	else if (_strnicmp(DEVICE, "ACPI\\", 5) == 0)
	{
		strcpy(ID, "PS2");
		strcpy(CONNECTION, "PS/2");
	}

	if (
		LOCALFUNCTION__HAS(DEVICE, "BTHENUM") ||
		LOCALFUNCTION__HAS(DEVICE, "{00001124") ||
		LOCALFUNCTION__HAS(DEVICE, "BTHLE")
	)
		strcpy(CONNECTION, "Bluetooth");

	free(DEVICE);

	if (ID[0] == '\0')
		return ;

	for (INDEX = 0; INDEX < SCAN->INPUT_COUNT; INDEX++)
		if (strcmp(SCAN->INPUTS[INDEX].ID, ID) == 0)
			break ;

	if (INDEX >= SCAN->INPUT_COUNT)
	{
		if (SCAN->INPUT_COUNT >= SCAN_MAX_INPUTS)
			return ;

		INDEX = SCAN->INPUT_COUNT++;
		memset(&SCAN->INPUTS[INDEX], 0, sizeof(S_SCAN_INPUT));
		strcpy(SCAN->INPUTS[INDEX].ID, ID);
		strcpy(SCAN->INPUTS[INDEX].CONNECTION, CONNECTION);
		LOCALFUNCTION__USB_NAME(ID, SCAN->INPUTS[INDEX].NAME,
			sizeof(SCAN->INPUTS[INDEX].NAME));
	}

	ONE = &SCAN->INPUTS[INDEX];

	if (KEYBOARD)
		ONE->KEYBOARD = 1;
	else
		ONE->MOUSE = 1;
}

static void
	LOCALFUNCTION__KEYBOARD(IWbemClassObject *ROW, void *DATA)
{
	LOCALFUNCTION__INPUT((S_SCAN *)DATA, ROW, 1);
}

static void
	LOCALFUNCTION__MOUSE(IWbemClassObject *ROW, void *DATA)
{
	LOCALFUNCTION__INPUT((S_SCAN *)DATA, ROW, 0);
}

static void
	LOCALFUNCTION__SCAN_INPUTS(S_SCAN *SCAN)
{
	S_SCAN_INPUT	*ONE;
	const char		*TYPE;
	const char		*BRAND;
	const char		*WHAT;
	char			NAME[200];
	unsigned		VENDOR;
	int				AT;

	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT PNPDeviceID FROM Win32_Keyboard",
		&LOCALFUNCTION__KEYBOARD, SCAN);
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT PNPDeviceID FROM Win32_PointingDevice",
		&LOCALFUNCTION__MOUSE, SCAN);

	for (AT = 0; AT < SCAN->INPUT_COUNT; AT++)
	{
		ONE = &SCAN->INPUTS[AT];
		VENDOR = 0;
		sscanf(ONE->ID, "%x", &VENDOR);
		BRAND = LOCALFUNCTION__VENDOR(VENDOR);

		/* BOTH ON ONE RECEIVER: ONE OBJECT, "KEYBOARD AND MOUSE" */
		if (ONE->KEYBOARD && ONE->MOUSE)
		{
			TYPE = "input_set";
			WHAT = "Keyboard and mouse";
		}
		else if (ONE->KEYBOARD)
		{
			TYPE = "keyboard";
			WHAT = "Keyboard";
		}
		else
		{
			TYPE = "mouse";
			WHAT = "Mouse";
		}

		if (BRAND != NULL)
			snprintf(NAME, sizeof(NAME), "%s %s", BRAND, WHAT);
		else
			snprintf(NAME, sizeof(NAME), "%s", WHAT);

		JSON_OBJECT_BEGIN(SCAN->JSON);
		JSON_KEY(SCAN->JSON, "type");
		JSON_STRING(SCAN->JSON, TYPE);
		JSON_KEY(SCAN->JSON, "name");
		JSON_STRING(SCAN->JSON, NAME);
		JSON_KEY(SCAN->JSON, "check");
		JSON_BOOL(SCAN->JSON, 1);
		JSON_KEY(SCAN->JSON, "fields");
		JSON_OBJECT_BEGIN(SCAN->JSON);
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "brand", BRAND);
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "model", ONE->NAME);

		if (
			(strcmp(TYPE, "input_set") == 0) &&
			(strcmp(ONE->CONNECTION, "USB") == 0)
		)
			LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "connection", "Wireless");
		else
			LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "connection",
				ONE->CONNECTION);

		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "receiver", ONE->ID);
		JSON_OBJECT_END(SCAN->JSON);
		JSON_OBJECT_END(SCAN->JSON);
	}
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                    KEYBOARDS AND MICE                    |  //\\  */
/* '""""' #==========================================================# '""""' */

/* .,,,,. #==========================================================# .,,,,. */
/*  \\//  |                         PRINTERS                         |  \\//  */
/*   \/   #==========================================================#   \/   */
/* THE ADDRESS OF A STANDARD TCP/IP PORT, BY THE PORT'S NAME */
typedef struct S_SCAN_PORT
{
	const char	*NAME;
	char		ADDRESS[128];
}	S_SCAN_PORT;

static void
	LOCALFUNCTION__PORT(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN_PORT	*PORT;
	char		*NAME;
	char		*ADDRESS;

	PORT = (S_SCAN_PORT *)DATA;
	NAME = WMI_TEXT(ROW, L"Name");
	ADDRESS = WMI_TEXT(ROW, L"HostAddress");

	if ((NAME != NULL) && (ADDRESS != NULL) && (strcmp(NAME, PORT->NAME) == 0))
		snprintf(PORT->ADDRESS, sizeof(PORT->ADDRESS), "%s", ADDRESS);

	free(NAME);
	free(ADDRESS);
}

/* 1 = A PRINTER THAT IS NOT PAPER: PDF, XPS, ONENOTE, FAX, REMOTE ... */
static int
	LOCALFUNCTION__NOT_PAPER(const char *NAME, const char *DRIVER,
		const char *PORT)
{
	static const char	*WORDS[] = {
		"PDF", "XPS", "OneNote", "Fax", "Remote Desktop", "Easy Print",
		"Snagit", "Send To", "Image Writer", "Document Writer", "redirected",
		"Bullzip", "doPDF", "Foxit", "Nitro", "Universal Print", NULL
	};
	int					AT;

	if (
		LOCALFUNCTION__HAS(PORT, "PORTPROMPT") ||
		LOCALFUNCTION__HAS(PORT, "nul:") ||
		LOCALFUNCTION__HAS(PORT, "FILE:") ||
		LOCALFUNCTION__HAS(PORT, "SHRFAX") ||
		LOCALFUNCTION__HAS(PORT, "XPSPort") ||
		LOCALFUNCTION__HAS(PORT, "TS0") ||
		LOCALFUNCTION__HAS(PORT, "OneNote")
	)
		return (1);

	for (AT = 0; WORDS[AT] != NULL; AT++)
		if (
			LOCALFUNCTION__HAS(NAME, WORDS[AT]) ||
			LOCALFUNCTION__HAS(DRIVER, WORDS[AT])
		)
			return (1);

	return (0);
}

/* "192.168.1.50" FROM "IP_192.168.1.50" OR "192.168.1.50_1" */
static int
	LOCALFUNCTION__IP_IN(const char *TEXT, char *IP)
{
	unsigned	A;
	unsigned	B;
	unsigned	C;
	unsigned	D;

	if (TEXT == NULL)
		return (0);

	if (_strnicmp(TEXT, "IP_", 3) == 0)
		TEXT += 3;

	if (
		(sscanf(TEXT, "%u.%u.%u.%u", &A, &B, &C, &D) != 4) ||
		(A > 255) || (B > 255) || (C > 255) || (D > 255)
	)
		return (0);

	snprintf(IP, 32, "%u.%u.%u.%u", A, B, C, D);
	return (1);
}

static void
	LOCALFUNCTION__PRINTER(IWbemClassObject *ROW, void *DATA)
{
	S_SCAN		*SCAN;
	S_SCAN_PORT	PORT;
	char		*NAME;
	char		*DRIVER;
	char		*PORT_NAME;
	char		*SHARE;
	char		*SPACE;
	char		IP[32];
	char		BRAND[64];
	char		NOTE[512];

	SCAN = (S_SCAN *)DATA;
	NAME = WMI_TEXT(ROW, L"Name");
	DRIVER = WMI_TEXT(ROW, L"DriverName");
	PORT_NAME = WMI_TEXT(ROW, L"PortName");

	if (
		(NAME == NULL) ||
		LOCALFUNCTION__NOT_PAPER(NAME, DRIVER, PORT_NAME)
	)
	{
		free(NAME);
		free(DRIVER);
		free(PORT_NAME);
		return ;
	}

	IP[0] = '\0';

	if (!LOCALFUNCTION__IP_IN(PORT_NAME, IP) && (PORT_NAME != NULL))
	{
		PORT.NAME = PORT_NAME;
		PORT.ADDRESS[0] = '\0';
		WMI_QUERY(L"ROOT\\CIMV2", L"SELECT Name, HostAddress FROM "
			L"Win32_TCPIPPrinterPort", &LOCALFUNCTION__PORT, &PORT);

		if (!LOCALFUNCTION__IP_IN(PORT.ADDRESS, IP))
			snprintf(IP, sizeof(IP), "%s", "");
	}

	/* THE MAKER: THE DRIVER'S FIRST WORD ("HP LaserJet ..." -> "HP") */
	snprintf(BRAND, sizeof(BRAND), "%s", TEXT_OR(DRIVER, ""));
	SPACE = strchr(BRAND, ' ');

	if (SPACE != NULL)
		*SPACE = '\0';

	NOTE[0] = '\0';

	if (strncmp(NAME, "\\\\", 2) == 0)
		snprintf(NOTE, sizeof(NOTE), "Shared from %s", NAME);

	if (WMI_NUMBER(ROW, L"Default") && (NOTE[0] != '\0'))
		strcat(NOTE, ". The default printer here");
	else if (WMI_NUMBER(ROW, L"Default"))
		strcpy(NOTE, "The default printer here");

	JSON_OBJECT_BEGIN(SCAN->JSON);
	JSON_KEY(SCAN->JSON, "type");
	JSON_STRING(SCAN->JSON, "printer");
	JSON_KEY(SCAN->JSON, "name");
	JSON_STRING(SCAN->JSON, NAME);
	STEPS_ITEM(NAME, 0, 0);
	JSON_KEY(SCAN->JSON, "check");
	JSON_BOOL(SCAN->JSON, 1);

	if (NOTE[0] != '\0')
	{
		JSON_KEY(SCAN->JSON, "note");
		JSON_STRING(SCAN->JSON, NOTE);
	}

	JSON_KEY(SCAN->JSON, "fields");
	JSON_OBJECT_BEGIN(SCAN->JSON);
	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "brand", BRAND);
	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "model", DRIVER);
	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "ip", IP);

	if (IP[0] != '\0')
		LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "ip_mode", "Static");

	LOCALFUNCTION__FIELD_TEXT(SCAN->JSON, "driver", DRIVER);
	SHARE = WMI_TEXT(ROW, L"ShareName");

	if (WMI_NUMBER(ROW, L"Shared"))
		LOCALFUNCTION__FIELD(SCAN->JSON, "share_name", SHARE);
	else
		free(SHARE);

	LOCALFUNCTION__FIELD(SCAN->JSON, "location", WMI_TEXT(ROW, L"Location"));
	JSON_OBJECT_END(SCAN->JSON);
	JSON_OBJECT_END(SCAN->JSON);
	free(NAME);
	free(DRIVER);
	free(PORT_NAME);
}
/*   /\   #==========================================================#   /\   */
/*  //\\  |                         PRINTERS                         |  //\\  */
/* '""""' #==========================================================# '""""' */

/* scope.scan: EVERYTHING ABOVE, AS ONE ANSWER */
static char *
	SCAN_RUN(wv_value *ARGS)
{
	S_SCAN	*SCAN;
	S_JSON	JSON;
	WCHAR	COMPUTER[MAX_COMPUTERNAME_LENGTH + 1];
	DWORD	SIZE;
	HRESULT	STARTED;

	(void)ARGS;
	SCAN = (S_SCAN *)calloc(1, sizeof(S_SCAN));

	if (SCAN == NULL)
		return (ANSWER_FAIL("memory", "Out of memory"));

	STARTED = CoInitializeEx(NULL, COINIT_MULTITHREADED);
	JSON_INIT(&JSON);
	SCAN->JSON = &JSON;
	SIZE = MAX_COMPUTERNAME_LENGTH + 1;
	COMPUTER[0] = L'\0';
	GetComputerNameW(COMPUTER, &SIZE);
	JSON_OBJECT_BEGIN(&JSON);
	JSON_KEY(&JSON, "computer");
	JSON_WSTRING(&JSON, COMPUTER);
	JSON_KEY(&JSON, "items");
	JSON_ARRAY_BEGIN(&JSON);
	STEPS_BEGIN("monitors");
	LOCALFUNCTION__READ_MONITORS(SCAN);
	LOCALFUNCTION__SCAN_PC(SCAN);
	LOCALFUNCTION__SCAN_MONITORS(SCAN);
	STEPS_BEGIN("inputs");
	LOCALFUNCTION__SCAN_INPUTS(SCAN);
	LOCALFUNCTION__SCAN_DRIVES(SCAN);
	STEPS_BEGIN("printers");
	WMI_QUERY(L"ROOT\\CIMV2", L"SELECT * FROM Win32_Printer",
		&LOCALFUNCTION__PRINTER, SCAN);
	JSON_ARRAY_END(&JSON);
	JSON_OBJECT_END(&JSON);

	if (SUCCEEDED(STARTED))
		CoUninitialize();

	free(SCAN);
	return (ANSWER_OK_JSON(&JSON));
}

#endif /* !SCAN_H */
