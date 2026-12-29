/******************************************************************************\
# H - PORTS                                      #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/23 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/29 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/******************************************************************************\
|* __________________________________________________________________________ *|
|*|                     THE SOCKETS OF THIS PC, USED OR NOT                  |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| PORTS_FIND COUNTS THE SOCKETS A PERSON CAN PLUG SOMETHING INTO, ALSO THE |*|
|*| EMPTY ONES. NOTHING NEEDS AN ADMINISTRATOR. WHERE EACH COUNT COMES FROM: |*|
|*|                                                                          |*|
|*| - USB: WINDOWS' USB HUBS. EVERY PORT OF THE PC'S OWN HUBS THAT THE BOARD |*|
|*|   SAYS A PERSON CAN REACH. A USB 3 SOCKET IS TWO PORTS (ONE FOR EACH     |*|
|*|   SPEED): ONLY ITS USB 2 HALF IS COUNTED. A HUB PLUGGED IN IS NOT PART   |*|
|*|   OF THE PC. INTEL'S CHIPSETS FROM 2012 TO 2014 SHOW ONE SOCKET UNDER    |*|
|*|   TWO CONTROLLERS: IT COUNTS ONCE.                                       |*|
|*|   A BOARD THAT SAYS NOTHING (A CHEAP ONE) LEAVES ONLY WHAT ITS CHIPSET   |*|
|*|   COULD HAVE: MORE THAN THE CASE HAS. SCOPE.JS TAKES THE USUAL NUMBER.   |*|
|*| - NETWORK: THE REAL WIRED CARDS, CONNECTED OR NOT.                       |*|
|*| - VGA, HDMI, DISPLAYPORT, DVI, SERIAL, AUDIO: THE BIOS' OWN LIST (SMBIOS |*|
|*|   TYPE 8). WITHOUT PICTURE SOCKETS IN IT, THE GRAPHICS DRIVER SAYS WHICH |*|
|*|   KINDS THERE ARE (HOW MANY IT DOES NOT SAY RELIABLY).                   |*|
|*|                                                                          |*|
|*| A LAPTOP IS SPECIAL: ITS CAMERA, BLUETOOTH AND CARD READER SIT ON USB    |*|
|*| PORTS THE BOARD OFTEN CALLS SOCKETS, AND THE DISPLAYPORT ITS DRIVER      |*|
|*| KNOWS IS THE ONE THAT GOES OUT OF ITS USB-C. NEITHER IS COUNTED.         |*|
|*|                                                                          |*|
|*| A BIOS LIST CAN BE WRONG, SO EVERY COUNT SAYS WHERE IT IS FROM AND CAN   |*|
|*| BE CHANGED IN SCOPE BEFORE IT IS SAVED.                                  |*|
|*|__________________________________________________________________________|*|
\******************************************************************************/

#ifndef PORTS_H
#define PORTS_H 202612 /* VERSION */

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
#include <windows.h>
/******* "^^^^^^^^^^^"
 * HANDLE	CreateFileW(
 * 	LPCWSTR, DWORD, DWORD, LPSECURITY_ATTRIBUTES, DWORD, DWORD, HANDLE
 * );
 * BOOL	DeviceIoControl(
 * 	HANDLE, DWORD, LPVOID, DWORD, LPVOID, DWORD, LPDWORD, LPOVERLAPPED
 * );
 */
#include <setupapi.h>
/******* "^^^^^^^^^^^^"
 * typedef	HDEVINFO;
 * HDEVINFO	SetupDiGetClassDevsW(const GUID *, PCWSTR, HWND, DWORD);
 * BOOL		SetupDiEnumDeviceInfo(HDEVINFO, DWORD, SP_DEVINFO_DATA *);
 * BOOL		SetupDiGetDeviceInstanceIdW(
 * 	HDEVINFO, SP_DEVINFO_DATA *, PWSTR, DWORD, DWORD *
 * );
 */
#include <stdarg.h>
/******* "^^^^^^^^"
 * #define va_start(LIST, LAST)
 * #define va_end(LIST)
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] KINDS [v] ****************************** */
#define PORTS_USB_A 0
#define PORTS_USB_C 1
#define PORTS_RJ45 2
#define PORTS_VGA 3
#define PORTS_HDMI 4
#define PORTS_DP 5
#define PORTS_DVI 6
#define PORTS_SERIAL 7
#define PORTS_JACK 8
#define PORTS_RJ11 9
#define PORTS_KINDS 10

#define PORTS_INTEL 0X8087 /* INTEL'S HUB INSIDE THE CHIPSET */
#define PORTS_LINES 16 /* USB 2 LINES OUT OF AN INTEL CHIPSET (14 AT MOST) */
#define PORTS_LINE_SOCKET 1 /* COUNTED AS USB-A */
#define PORTS_LINE_EMPTY 2 /* THE SAME, NOTHING IN IT */
#define PORTS_LINE_C 3 /* COUNTED AS USB-C */
#define PORTS_MAX_USB 64 /* USB DEVICES WE REMEMBER */
#define PORTS_MAX_NOTES 7000 /* LETTERS OF "WHAT SCOPE SAW" */

/* QUANTUM PLAN'S NAMES FOR THEM (CONNECTORS IN CORE.JS) */
static const char	*G_PORTS_NAMES[PORTS_KINDS] = {
	"usb_a",
	"usb_c",
	"rj45",
	"vga",
	"hdmi",
	"dp",
	"dvi",
	"serial",
	"jack",
	"rj11"
};

/* A DEVICE IN ONE OF THE PC'S OWN USB PORTS, AND IF A PERSON CAN REACH THAT */
typedef struct S_PORTS_USB
{
	unsigned	VENDOR;
	unsigned	PRODUCT;
	int			REACHED;
}	S_PORTS_USB;

/* THE ANSWER: HOW MANY OF EACH (-1: NOT KNOWN), AND WHO SAID IT */
typedef struct S_PORTS
{
	int			COUNT[PORTS_KINDS];
	const char	*FROM[PORTS_KINDS]; /* "windows", "bios", "some" ... */
	int			USB_LEAST; /* USB-A SOCKETS THAT ARE THERE FOR SURE */
	S_PORTS_USB	USB[PORTS_MAX_USB];
	int			USB_COUNT;
	char		NOTES[PORTS_MAX_NOTES]; /* WHAT EACH SOURCE SAID, TO READ */
}	S_PORTS;

/* WHAT A USB DEVICE IS, AS WINDOWS FILES IT ("Bluetooth", "Camera") */
typedef struct S_PORTS_CLASS
{
	char	ID[24]; /* "VID_0BDA&PID_0129" */
	char	CLASS[32];
	char	NAME[72];
}	S_PORTS_CLASS;

/* WHAT EACH SOURCE FOUND, BEFORE THEY ARE PUT TOGETHER */
typedef struct S_PORTS_SEEN
{
	S_PORTS			*RESULT; /* ITS NOTES AND USB LIST ARE WRITTEN ON THE WAY */
	S_PORTS_CLASS	CLASSES[PORTS_MAX_USB];
	int				CLASS_COUNT;
	int				LAPTOP;
	int				BIOS[PORTS_KINDS];
	int				BIOS_LISTED; /* SOCKETS OUTSIDE IN ITS LIST (0: NO LIST) */
	int				USB_A;
	int				USB_C;
	int				USB_HUBS; /* THE PC'S OWN HUBS THAT ANSWERED */
	int				USB_HIDDEN; /* PORTS THE BOARD SAYS NOBODY CAN REACH */
	int				USB_FAST; /* USB-A SOCKETS WITH A USB 3 HALF */
	int				USB_SLOW; /* EMPTY ONES WITHOUT IT: MAYBE NO SOCKET */
	int				INTEL; /* THIS CONTROLLER IS THE CHIPSET'S OWN */
	BYTE			LINES[2][PORTS_LINES]; /* PORTS_LINE_...: OLD, NEW */
	int				CAMERAS;
	int				DRIVER[PORTS_KINDS]; /* THE GRAPHICS DRIVER'S OUTPUTS */
	int				NETWORK;
	int				SOUND;
	int				SERIAL;
	int				IN_USE[PORTS_KINDS]; /* MONITORS CONNECTED NOW */
}	S_PORTS_SEEN;

/* ONE MORE LINE OF "WHAT SCOPE SAW" (IT CAN BE COPIED WHEN A COUNT IS WRONG) */
static void
	LOCALFUNCTION__PORTS_NOTE(S_PORTS *RESULT, const char *FORMAT, ...)
{
	const size_t	USED = strlen(RESULT->NOTES);
	va_list			LIST;

	if (USED + 200 > PORTS_MAX_NOTES)
		return ;

	va_start(LIST, FORMAT);
	vsnprintf(RESULT->NOTES + USED, PORTS_MAX_NOTES - USED, FORMAT, LIST);
	va_end(LIST);
	RESULT->NOTES[PORTS_MAX_NOTES - 1] = '\0';
}
/* ***************************** [^] KINDS [^] ****************************** */

/* ****************************** [v] BIOS [v] ****************************** *\
 * O - THE BIOS' TABLES (SMBIOS), TYPE 8: ONE ENTRY FOR EACH CONNECTOR
 * :.., BYTE 4, 5: ITS NAME ON THE BOARD, AND THE CONNECTOR THERE
 * :
 * :.., BYTE 6, 7: ITS NAME OUTSIDE, AND THE CONNECTOR THERE (0: NONE)
 * :
 * :.., BYTE 8: WHAT IT IS FOR
 *
 * AN ENTRY'S TEXTS STAND AFTER IT, EACH ENDING WITH 0, THE LAST WITH TWO.
\* ****************************** [v] BIOS [v] ****************************** */
/* 1 = TEXT HAS WORD IN IT, BIG OR SMALL LETTERS */
static int
	LOCALFUNCTION__PORTS_HAS(const char *TEXT, const char *WORD)
{
	const size_t	LENGTH = strlen(WORD);

	for (; *TEXT != '\0'; TEXT++)
		if (_strnicmp(TEXT, WORD, LENGTH) == 0)
			return (1);

	return (0);
}

/* TEXT NUMBER (FROM 1) OF AN ENTRY WHOSE TEXTS START AT AT. "" = NONE */
static const char *
	LOCALFUNCTION__PORTS_BIOS_TEXT(const char *AT, const char *END, int NUMBER)
{
	if (NUMBER == 0)
		return ("");

	while ((--NUMBER > 0) && (AT < END) && (*AT != '\0'))
		AT += strlen(AT) + 1;

	if (AT >= END)
		return ("");

	return (AT);
}

/* WHICH KIND ONE ENTRY IS, OR -1. NAME IS BOTH ITS NAMES TOGETHER */
static int
	LOCALFUNCTION__PORTS_BIOS_KIND(BYTE PLUG, BYTE USE, const char *NAME)
{
	/* THUNDERBOLT, A TYPE-C SOCKET */
	if (
		(PLUG == 0X23) ||
		(USE == 0X23) ||
		LOCALFUNCTION__PORTS_HAS(NAME, "Type-C") ||
		LOCALFUNCTION__PORTS_HAS(NAME, "TypeC") ||
		LOCALFUNCTION__PORTS_HAS(NAME, "USB-C") ||
		LOCALFUNCTION__PORTS_HAS(NAME, "Thunderbolt")
	)
		return (PORTS_USB_C);

	if ((USE == 0X10) || (PLUG == 0X12))
		return (PORTS_USB_A);

	if ((USE == 0X1F) || (PLUG == 0X0B))
		return (PORTS_RJ45);

	if ((USE == 0X1E) || (PLUG == 0X0A))
		return (PORTS_RJ11);

	if ((USE == 0X1D) || (PLUG == 0X1F))
		return (PORTS_JACK);

	if (((USE >= 0X06) && (USE <= 0X09)) || (PLUG == 0X08) || (PLUG == 0X09))
		return (PORTS_SERIAL);

	/* A PICTURE: THE NAME SAYS WHICH, ELSE A 15 PIN SOCKET IS VGA */
	if ((USE == 0X1C) || (USE == 0X22) || (USE == 0XFF) || (USE == 0X00))
	{
		if (LOCALFUNCTION__PORTS_HAS(NAME, "HDMI"))
			return (PORTS_HDMI);

		if (LOCALFUNCTION__PORTS_HAS(NAME, "DVI"))
			return (PORTS_DVI);

		if (
			(USE == 0X22) ||
			LOCALFUNCTION__PORTS_HAS(NAME, "DisplayPort") ||
			LOCALFUNCTION__PORTS_HAS(NAME, "Display Port") ||
			LOCALFUNCTION__PORTS_HAS(NAME, "DP")
		)
			return (PORTS_DP);

		if (
			(PLUG == 0X06) ||
			(PLUG == 0X07) ||
			LOCALFUNCTION__PORTS_HAS(NAME, "VGA") ||
			LOCALFUNCTION__PORTS_HAS(NAME, "CRT")
		)
			return (PORTS_VGA);
	}

	return (-1);
}

static const char *
	LOCALFUNCTION__PORTS_NAME(int KIND)
{
	if ((KIND < 0) || (KIND >= PORTS_KINDS))
		return ("-");

	return (G_PORTS_NAMES[KIND]);
}

/* READS THE ENTRIES (WITHOUT WINDOWS' 8 BYTES IN FRONT) INTO SEEN */
static void
	LOCALFUNCTION__PORTS_BIOS_READ(
		const BYTE *TABLE,
		size_t SIZE,
		S_PORTS_SEEN *SEEN
	)
{
	const char	*END;
	const char	*TEXTS;
	const char	*INSIDE;
	const char	*OUTSIDE;
	char		NAME[160];
	size_t		AT;
	int			TEMPLATE;
	int			KIND;

	END = (const char *)TABLE + SIZE;
	TEMPLATE = 0;

	for (AT = 0; AT + 4 <= SIZE; )
	{
		const BYTE	*ONE = TABLE + AT;
		const BYTE	LENGTH = ONE[1];

		if ((LENGTH < 4) || (AT + LENGTH > SIZE) || (ONE[0] == 127))
			break ;

		TEXTS = (const char *)ONE + LENGTH;

		if ((ONE[0] == 8) && (LENGTH >= 9))
		{
			INSIDE = LOCALFUNCTION__PORTS_BIOS_TEXT(TEXTS, END, ONE[4]);
			OUTSIDE = LOCALFUNCTION__PORTS_BIOS_TEXT(TEXTS, END, ONE[6]);

			/*
			 * AMI'S EXAMPLE LIST, NEVER FILLED IN BY THE BOARD'S MAKER: THE
			 * SAME MADE-UP SOCKETS ("TV OUT" ...) ON MANY BOARDS
			 */
			if (
				(strcmp(INSIDE, "J1A1") == 0) &&
				LOCALFUNCTION__PORTS_HAS(OUTSIDE, "PS2Mouse")
			)
				TEMPLATE = 1;

			snprintf(NAME, sizeof(NAME), "%s %s", OUTSIDE, INSIDE);

			/* ONLY WHAT HAS A SOCKET ON THE OUTSIDE */
			if (ONE[7] != 0)
			{
				SEEN->BIOS_LISTED++;
				KIND = LOCALFUNCTION__PORTS_BIOS_KIND(ONE[7], ONE[8], NAME);
				LOCALFUNCTION__PORTS_NOTE(
					SEEN->RESULT,
					"bios: \"%.40s\" / \"%.40s\" plug %u use %u -> %s\n",
					OUTSIDE,
					INSIDE,
					(unsigned)ONE[7],
					(unsigned)ONE[8],
					LOCALFUNCTION__PORTS_NAME(KIND)
				);

				if (KIND >= 0)
					SEEN->BIOS[KIND]++;
			}
		}

		/* THE NEXT ENTRY: AFTER THE TWO ZEROS THAT END THE TEXTS */
		AT += LENGTH;

		while ((AT + 1 < SIZE) && ((TABLE[AT] != 0) || (TABLE[AT + 1] != 0)))
			AT++;

		AT += 2;
	}

	if (TEMPLATE)
	{
		LOCALFUNCTION__PORTS_NOTE(
			SEEN->RESULT, "bios: AMI's example list, not used\n"
		);
		memset(SEEN->BIOS, 0, sizeof(SEEN->BIOS));
		SEEN->BIOS_LISTED = 0;
	}
}

/* GetSystemFirmwareTable IS LOOKED UP: NOT EVERY MINGW HAS IT */
typedef UINT	(WINAPI *T_PORTS_FIRMWARE)(DWORD, DWORD, PVOID, DWORD);

static void
	LOCALFUNCTION__PORTS_BIOS(S_PORTS_SEEN *SEEN)
{
	T_PORTS_FIRMWARE	READ;
	BYTE				*TABLE;
	UINT				SIZE;
	DWORD				INSIDE;

	READ = (T_PORTS_FIRMWARE)(void (*)(void))GetProcAddress(
		GetModuleHandleW(L"kernel32.dll"),
		"GetSystemFirmwareTable"
	);

	if (READ == NULL)
		return ;

	SIZE = READ(0X52534D42, 0, NULL, 0); /* "RSMB" */

	if ((SIZE <= 8) || (SIZE > 0X400000))
		return ;

	TABLE = (BYTE *)calloc(1, SIZE + 2);

	if (TABLE == NULL)
		return ;

	if (READ(0X52534D42, 0, TABLE, SIZE) == SIZE)
	{
		/* 8 BYTES IN FRONT: THE VERSION, AND HOW LONG THE ENTRIES ARE */
		memcpy(&INSIDE, TABLE + 4, 4);

		if (INSIDE > SIZE - 8)
			INSIDE = SIZE - 8;

		LOCALFUNCTION__PORTS_BIOS_READ(TABLE + 8, INSIDE, SEEN);
	}

	free(TABLE);
}
/* ****************************** [^] BIOS [^] ****************************** */

/* ****************************** [v] USB [v] ******************************* *\
 * THE QUESTIONS usbioctl.h ASKS A HUB, AND THEIR ANSWERS. THEY ARE WRITTEN OUT
 * HERE: AN OLDER MINGW DOES NOT HAVE THE LAST TWO (WINDOWS 8 AND NEWER).
\* ****************************** [v] USB [v] ******************************* */
#define PORTS_IOCTL(NUMBER) (0X220000 | ((NUMBER) << 2))
#define PORTS_ASK_HUB PORTS_IOCTL(258) /* HOW MANY PORTS (OF A HUB) */
#define PORTS_ASK_ROOT PORTS_IOCTL(258) /* THE FIRST HUB (OF A CONTROLLER) */
#define PORTS_ASK_NAME PORTS_IOCTL(261) /* THE HUB IN A PORT */
#define PORTS_ASK_DEVICE PORTS_IOCTL(274) /* WHAT IS IN A PORT */
#define PORTS_ASK_SOCKET PORTS_IOCTL(278) /* THE SOCKET OF A PORT */
#define PORTS_ASK_SPEEDS PORTS_IOCTL(279) /* USB 2, USB 3 */

static const char	*G_PORTS_FILLED[2] = {"empty", "in use"};

static const GUID	G_PORTS_CONTROLLERS = {
	0X3ABF6F2D, 0X71C4, 0X462A,
	{0X8A, 0X92, 0X1E, 0X68, 0X61, 0XE6, 0XAF, 0X27}
};

#pragma pack(push, 1)
typedef struct S_PORTS_NAME
{
	ULONG	PORT; /* NOT IN PORTS_ASK_ROOT'S ANSWER */
	ULONG	LENGTH;
	WCHAR	NAME[512];
}	S_PORTS_NAME;

typedef struct S_PORTS_DEVICE
{
	ULONG	PORT;
	BYTE	DESCRIPTOR[18]; /* BYTE 8, 9: THE MAKER, 10, 11: THE PRODUCT */
	BYTE	CONFIGURATION;
	BYTE	SPEED;
	BYTE	IS_HUB;
	USHORT	ADDRESS;
	ULONG	PIPES;
	ULONG	STATUS;
	BYTE	PIPE_LIST[30 * 11];
}	S_PORTS_DEVICE;

typedef struct S_PORTS_SOCKET
{
	ULONG	PORT;
	ULONG	LENGTH;
	ULONG	FLAGS; /* 1: A PERSON CAN REACH IT, 8: TYPE-C */
	USHORT	COMPANION;
	USHORT	COMPANION_PORT;
	WCHAR	COMPANION_HUB[260];
}	S_PORTS_SOCKET;

typedef struct S_PORTS_SPEEDS
{
	ULONG	PORT;
	ULONG	LENGTH;
	ULONG	PROTOCOLS; /* 1: USB 1.1, 2: USB 2, 4: USB 3 */
	ULONG	FLAGS;
}	S_PORTS_SPEEDS;
#pragma pack(pop)

/* ONE QUESTION, THE SAME BUFFER FOR THE ANSWER. 1 = ANSWERED */
static int
	LOCALFUNCTION__PORTS_ASK(HANDLE HUB, DWORD QUESTION, void *DATA, DWORD SIZE)
{
	DWORD	DONE;

	DONE = 0;
	return (
		DeviceIoControl(
			HUB, QUESTION, DATA, SIZE, DATA, SIZE, &DONE, NULL
		) != 0
	);
}

static HANDLE
	LOCALFUNCTION__PORTS_OPEN(const WCHAR *PATH)
{
	return (
		CreateFileW(
			PATH,
			GENERIC_WRITE,
			FILE_SHARE_READ | FILE_SHARE_WRITE,
			NULL,
			OPEN_EXISTING,
			0,
			NULL
		)
	);
}

/* ONE OF A DEVICE'S TEXTS, INTO TEXT (EMPTY: IT HAS NONE) */
static void
	LOCALFUNCTION__PORTS_TEXT(
		HDEVINFO LIST,
		SP_DEVINFO_DATA *ONE,
		DWORD WHICH,
		char *TEXT,
		size_t SIZE
	)
{
	WCHAR	WIDE[256];
	char	*UTF8;

	TEXT[0] = '\0';
	memset(WIDE, 0, sizeof(WIDE));

	if (
		!SetupDiGetDeviceRegistryPropertyW(
			LIST, ONE, WHICH, NULL, (BYTE *)WIDE, sizeof(WIDE) - 2, NULL
		)
	)
		return ;

	UTF8 = WIDE_TO_UTF8(WIDE);
	snprintf(TEXT, SIZE, "%s", TEXT_OR(UTF8, ""));
	free(UTF8);
}

/* EVERY USB DEVICE THERE IS NOW, WITH THE KIND WINDOWS GIVES IT */
static void
	LOCALFUNCTION__PORTS_CLASSES(S_PORTS_SEEN *SEEN)
{
	HDEVINFO		LIST;
	SP_DEVINFO_DATA	ONE;
	S_PORTS_CLASS	*KEPT;
	WCHAR			ID[256];
	DWORD			AT;
	unsigned		VENDOR;
	unsigned		PRODUCT;

	LIST = SetupDiGetClassDevsW(
		NULL,
		L"USB",
		NULL,
		DIGCF_ALLCLASSES | DIGCF_PRESENT
	);

	if (LIST == INVALID_HANDLE_VALUE)
		return ;

	ONE.cbSize = sizeof(ONE);

	for (
		AT = 0;
		(SEEN->CLASS_COUNT < PORTS_MAX_USB) &&
		SetupDiEnumDeviceInfo(LIST, AT, &ONE);
		AT++
	)
	{
		if (
			!SetupDiGetDeviceInstanceIdW(LIST, &ONE, ID, 256, NULL) ||
			(swscanf(ID, L"USB\\VID_%x&PID_%x", &VENDOR, &PRODUCT) != 2)
		)
			continue ;

		KEPT = &SEEN->CLASSES[SEEN->CLASS_COUNT++];
		snprintf(
			KEPT->ID, sizeof(KEPT->ID), "VID_%04X&PID_%04X", VENDOR, PRODUCT
		);
		LOCALFUNCTION__PORTS_TEXT(
			LIST, &ONE, SPDRP_CLASS, KEPT->CLASS, sizeof(KEPT->CLASS)
		);
		LOCALFUNCTION__PORTS_TEXT(
			LIST, &ONE, SPDRP_FRIENDLYNAME, KEPT->NAME, sizeof(KEPT->NAME)
		);

		if (KEPT->NAME[0] == '\0')
			LOCALFUNCTION__PORTS_TEXT(
				LIST, &ONE, SPDRP_DEVICEDESC, KEPT->NAME, sizeof(KEPT->NAME)
			);
	}

	SetupDiDestroyDeviceInfoList(LIST);
}

/*
 * 1 = THIS IS A THING LAPTOPS HAVE BUILT IN: THE CAMERA (ONLY THE FIRST ONE, A
 * SECOND WAS PLUGGED IN), BLUETOOTH, A FINGERPRINT OR CARD READER.
 */
static int
	LOCALFUNCTION__PORTS_BUILT_IN(
		S_PORTS_SEEN *SEEN,
		unsigned VENDOR,
		unsigned PRODUCT
	)
{
	const S_PORTS_CLASS	*ONE;
	char				ID[24];
	int					AT;

	snprintf(ID, sizeof(ID), "VID_%04X&PID_%04X", VENDOR, PRODUCT);

	for (AT = 0; AT < SEEN->CLASS_COUNT; AT++)
	{
		ONE = &SEEN->CLASSES[AT];

		if (strcmp(ONE->ID, ID) != 0)
			continue ;

		if (
			(_stricmp(ONE->CLASS, "Camera") == 0) ||
			(_stricmp(ONE->CLASS, "Image") == 0)
		)
			return (SEEN->CAMERAS++ == 0);

		if (
			(_stricmp(ONE->CLASS, "Bluetooth") == 0) ||
			(_stricmp(ONE->CLASS, "Biometric") == 0) ||
			(_stricmp(ONE->CLASS, "SmartCardReader") == 0) ||
			(_stricmp(ONE->CLASS, "MTD") == 0) ||
			LOCALFUNCTION__PORTS_HAS(ONE->NAME, "Card Reader") ||
			LOCALFUNCTION__PORTS_HAS(ONE->NAME, "CardReader")
		)
			return (1);
	}

	return (0);
}

/* THE DEVICE IN A PORT: REMEMBERED FOR DRIVES.H, AND FOR THE NOTES */
static void
	LOCALFUNCTION__PORTS_REMEMBER(
		S_PORTS_SEEN *SEEN,
		unsigned VENDOR,
		unsigned PRODUCT,
		int REACHED
	)
{
	S_PORTS_USB	*ONE;
	char		ID[24];
	int			AT;

	if (SEEN->RESULT->USB_COUNT < PORTS_MAX_USB)
	{
		ONE = &SEEN->RESULT->USB[SEEN->RESULT->USB_COUNT++];
		ONE->VENDOR = VENDOR;
		ONE->PRODUCT = PRODUCT;
		ONE->REACHED = REACHED;
	}

	snprintf(ID, sizeof(ID), "VID_%04X&PID_%04X", VENDOR, PRODUCT);

	for (AT = 0; AT < SEEN->CLASS_COUNT; AT++)
		if (strcmp(SEEN->CLASSES[AT].ID, ID) == 0)
			LOCALFUNCTION__PORTS_NOTE(
				SEEN->RESULT,
				"      %s [%s] %s\n",
				ID,
				SEEN->CLASSES[AT].CLASS,
				SEEN->CLASSES[AT].NAME
			);
}

/*
 * 1 = INTEL'S HUB OF THE CHIPSET IS IN THIS ONE. IT IS THE FIRST HUB OF AN OLD
 * (USB 2) CONTROLLER THEN: ITS 2 OR 3 PORTS ARE FOR THAT HUB, NONE IS A SOCKET.
 */
static int
	LOCALFUNCTION__PORTS_CHIP_ROOT(HANDLE HUB, ULONG PORTS)
{
	S_PORTS_DEVICE	DEVICE;
	ULONG			PORT;
	unsigned		VENDOR;

	if (PORTS > 3)
		return (0);

	for (PORT = 1; PORT <= PORTS; PORT++)
	{
		memset(&DEVICE, 0, sizeof(DEVICE));
		DEVICE.PORT = PORT;

		if (
			!LOCALFUNCTION__PORTS_ASK(
				HUB, PORTS_ASK_DEVICE, &DEVICE, sizeof(DEVICE)
			) ||
			(DEVICE.STATUS == 0) ||
			!DEVICE.IS_HUB
		)
			continue ;

		VENDOR = DEVICE.DESCRIPTOR[8] | (DEVICE.DESCRIPTOR[9] << 8);

		if (VENDOR == PORTS_INTEL)
			return (1);
	}

	return (0);
}

/*
 * WHERE A PORT'S USB 2 LINE LEAVES AN INTEL CHIPSET (0 TO 13) IS KEPT, OR NULL.
 *
 * - THE OLD CONTROLLERS HAVE A HUB EACH: LINES 0 TO 7 (8 PORTS), 8 TO 13 (6).
 * - THE NEW ONE (USB 3) HAS ITS PORTS IN THE SAME ORDER, ON ITS FIRST HUB.
 */
static BYTE *
	LOCALFUNCTION__PORTS_LINE(
		S_PORTS_SEEN *SEEN,
		int DEPTH,
		ULONG PORTS,
		ULONG PORT
	)
{
	if (!SEEN->INTEL)
		return (NULL);

	if ((DEPTH == 0) && (PORTS > 3) && (PORT <= PORTS_LINES))
		return (&SEEN->LINES[1][PORT - 1]);

	if ((DEPTH == 1) && (PORTS == 8))
		return (&SEEN->LINES[0][PORT - 1]);

	if ((DEPTH == 1) && (PORTS == 6))
		return (&SEEN->LINES[0][PORT + 7]);

	return (NULL);
}

/* A LINE BOTH CONTROLLERS CALL A SOCKET IS ONE SOCKET: THE OLD ONE'S GOES */
static void
	LOCALFUNCTION__PORTS_TWICE(S_PORTS_SEEN *SEEN)
{
	int	AT;
	int	TWICE;

	TWICE = 0;

	for (AT = 0; AT < PORTS_LINES; AT++)
	{
		if ((SEEN->LINES[0][AT] == 0) || (SEEN->LINES[1][AT] == 0))
			continue ;

		TWICE++;

		if (SEEN->LINES[0][AT] == PORTS_LINE_C)
			SEEN->USB_C--;
		else
			SEEN->USB_A--;

		if (SEEN->LINES[0][AT] == PORTS_LINE_EMPTY)
			SEEN->USB_SLOW--;
	}

	if (TWICE > 0)
		LOCALFUNCTION__PORTS_NOTE(
			SEEN->RESULT, "usb: %d under two controllers\n", TWICE
		);
}

/*
 * COUNTS THE PORTS OF ONE OF THE PC'S OWN HUBS (NAME WITHOUT "\\.\"). A HUB IN
 * ONE OF ITS PORTS IS THE PC'S OWN TOO WHEN NOBODY CAN REACH THAT PORT, OR WHEN
 * IT IS THE ONE INTEL HAS IN THE CHIPSET; ELSE SOMEONE PLUGGED IT IN: THE PORT
 * IS A SOCKET, WHAT IS BEHIND IT IS NOT.
 */
static void
	LOCALFUNCTION__PORTS_HUB(const WCHAR *NAME, S_PORTS_SEEN *SEEN, int DEPTH)
{
	WCHAR			PATH[600];
	BYTE			NODE[96];
	S_PORTS_DEVICE	DEVICE;
	S_PORTS_SOCKET	SOCKET_OF;
	S_PORTS_SPEEDS	SPEEDS;
	S_PORTS_NAME	INNER;
	BYTE			*LINE;
	HANDLE			HUB;
	ULONG			PORT;
	ULONG			PORTS;
	unsigned		VENDOR;
	unsigned		PRODUCT;
	int				REACHED;
	int				OWN_HUB;
	int				FILLED;
	int				CHIP_ROOT;

	if ((NAME[0] == L'\0') || (DEPTH > 5))
		return ;

	_snwprintf(PATH, 600, L"\\\\.\\%ls", NAME);
	PATH[599] = L'\0';
	HUB = LOCALFUNCTION__PORTS_OPEN(PATH);

	if (HUB == INVALID_HANDLE_VALUE)
		return ;

	memset(NODE, 0, sizeof(NODE));

	if (!LOCALFUNCTION__PORTS_ASK(HUB, PORTS_ASK_HUB, NODE, sizeof(NODE)))
	{
		CloseHandle(HUB);
		return ;
	}

	SEEN->USB_HUBS++;
	PORTS = NODE[6]; /* bNumberOfPorts */
	CHIP_ROOT = (DEPTH == 0) && LOCALFUNCTION__PORTS_CHIP_ROOT(HUB, PORTS);
	LOCALFUNCTION__PORTS_NOTE(
		SEEN->RESULT, "usb: hub, %lu ports, %d deep\n", PORTS, DEPTH
	);

	for (PORT = 1; PORT <= PORTS; PORT++)
	{
		memset(&SPEEDS, 0, sizeof(SPEEDS));
		SPEEDS.PORT = PORT;
		SPEEDS.LENGTH = sizeof(SPEEDS);
		SPEEDS.PROTOCOLS = 4; /* WE KNOW USB 3 */

		/* THE USB 3 HALF OF A SOCKET, OR AN OLD CONTROLLER'S COPY OF ONE */
		if (
			LOCALFUNCTION__PORTS_ASK(
				HUB, PORTS_ASK_SPEEDS, &SPEEDS, sizeof(SPEEDS)
			) &&
			!(SPEEDS.PROTOCOLS & 2)
		)
			continue ;

		memset(&SOCKET_OF, 0, sizeof(SOCKET_OF));
		SOCKET_OF.PORT = PORT;
		REACHED = 1;

		if (
			LOCALFUNCTION__PORTS_ASK(
				HUB, PORTS_ASK_SOCKET, &SOCKET_OF, sizeof(SOCKET_OF)
			)
		)
			REACHED = (SOCKET_OF.FLAGS & 1) != 0;

		memset(&DEVICE, 0, sizeof(DEVICE));
		DEVICE.PORT = PORT;
		FILLED = LOCALFUNCTION__PORTS_ASK(
			HUB, PORTS_ASK_DEVICE, &DEVICE, sizeof(DEVICE)
		) && (DEVICE.STATUS != 0);
		VENDOR = DEVICE.DESCRIPTOR[8] | (DEVICE.DESCRIPTOR[9] << 8);
		PRODUCT = DEVICE.DESCRIPTOR[10] | (DEVICE.DESCRIPTOR[11] << 8);
		OWN_HUB = FILLED && DEVICE.IS_HUB &&
			(!REACHED || (VENDOR == PORTS_INTEL));
		LOCALFUNCTION__PORTS_NOTE(
			SEEN->RESULT,
			"  port %lu: flags %lu, usb 3 half %u, %s\n",
			PORT,
			SOCKET_OF.FLAGS,
			(unsigned)SOCKET_OF.COMPANION_PORT,
			G_PORTS_FILLED[FILLED]
		);

		if (FILLED)
			LOCALFUNCTION__PORTS_REMEMBER(SEEN, VENDOR, PRODUCT, REACHED);

		if (OWN_HUB)
		{
			memset(&INNER, 0, sizeof(INNER));
			INNER.PORT = PORT;

			if (
				LOCALFUNCTION__PORTS_ASK(
					HUB, PORTS_ASK_NAME, &INNER, sizeof(INNER) - 2
				)
			)
				LOCALFUNCTION__PORTS_HUB(INNER.NAME, SEEN, DEPTH + 1);

			continue ;
		}

		/* NEXT TO THE CHIPSET'S OWN HUB: NEVER A SOCKET */
		if (CHIP_ROOT && !FILLED)
			continue ;

		LINE = LOCALFUNCTION__PORTS_LINE(SEEN, DEPTH, PORTS, PORT);

		if (!REACHED)
			SEEN->USB_HIDDEN++;
		else if (SOCKET_OF.FLAGS & 8)
		{
			SEEN->USB_C++;

			if (LINE != NULL)
				*LINE = PORTS_LINE_C;
		}
		else if (
			SEEN->LAPTOP &&
			FILLED &&
			(SOCKET_OF.COMPANION_PORT == 0) &&
			LOCALFUNCTION__PORTS_BUILT_IN(SEEN, VENDOR, PRODUCT)
		)
			LOCALFUNCTION__PORTS_NOTE(
				SEEN->RESULT, "      built in, not a socket\n"
			);
		else
		{
			SEEN->USB_A++;
			SEEN->RESULT->USB_LEAST += FILLED;

			if (LINE != NULL)
				*LINE = PORTS_LINE_SOCKET;

			if (SOCKET_OF.COMPANION_PORT != 0)
				SEEN->USB_FAST++;
			else if (!FILLED)
			{
				SEEN->USB_SLOW++;

				if (LINE != NULL)
					*LINE = PORTS_LINE_EMPTY;
			}
		}
	}

	CloseHandle(HUB);
}

/* EVERY USB CONTROLLER OF THE PC, FROM ITS FIRST HUB ON */
static void
	LOCALFUNCTION__PORTS_USB(S_PORTS_SEEN *SEEN)
{
	SP_DEVICE_INTERFACE_DATA			ONE;
	SP_DEVICE_INTERFACE_DETAIL_DATA_W	*DETAIL;
	BYTE								BUFFER[1200];
	S_PORTS_NAME						ROOT;
	HDEVINFO							LIST;
	HANDLE								CONTROLLER;
	DWORD								AT;

	LIST = SetupDiGetClassDevsW(
		&G_PORTS_CONTROLLERS,
		NULL,
		NULL,
		DIGCF_PRESENT | DIGCF_DEVICEINTERFACE
	);

	if (LIST == INVALID_HANDLE_VALUE)
		return ;

	ONE.cbSize = sizeof(ONE);

	for (
		AT = 0;
		SetupDiEnumDeviceInterfaces(
			LIST, NULL, &G_PORTS_CONTROLLERS, AT, &ONE
		);
		AT++
	)
	{
		DETAIL = (SP_DEVICE_INTERFACE_DETAIL_DATA_W *)BUFFER;
		DETAIL->cbSize = sizeof(SP_DEVICE_INTERFACE_DETAIL_DATA_W);

		if (
			!SetupDiGetDeviceInterfaceDetailW(
				LIST, &ONE, DETAIL, sizeof(BUFFER), NULL, NULL
			)
		)
			continue ;

		/* "\\?\pci#ven_8086&dev_1e31&...": INTEL'S, NOT ONE ON A CARD */
		SEEN->INTEL = (wcsstr(DETAIL->DevicePath, L"ven_8086") != NULL) ||
			(wcsstr(DETAIL->DevicePath, L"VEN_8086") != NULL);
		CONTROLLER = LOCALFUNCTION__PORTS_OPEN(DETAIL->DevicePath);

		if (CONTROLLER == INVALID_HANDLE_VALUE)
			continue ;

		/* ITS ANSWER HAS NO PORT NUMBER IN FRONT: IT STARTS AT LENGTH */
		memset(&ROOT, 0, sizeof(ROOT));

		if (
			LOCALFUNCTION__PORTS_ASK(
				CONTROLLER,
				PORTS_ASK_ROOT,
				&ROOT.LENGTH,
				sizeof(ROOT) - sizeof(ROOT.PORT) - 2
			)
		)
			LOCALFUNCTION__PORTS_HUB(ROOT.NAME, SEEN, 0);

		CloseHandle(CONTROLLER);
	}

	SetupDiDestroyDeviceInfoList(LIST);
	LOCALFUNCTION__PORTS_TWICE(SEEN);
}
/* ****************************** [^] USB [^] ******************************* */

/* **************************** [v] PICTURE [v] ***************************** *\
 * QueryDisplayConfig LISTS EVERY WAY FROM THE GRAPHICS CARD TO AN OUTPUT. IT IS
 * LOOKED UP (WINDOWS 7 AND NEWER), AND ITS ANSWER IS WRITTEN OUT HERE.
\* **************************** [v] PICTURE [v] ***************************** */
typedef struct S_PORTS_PATH
{
	BYTE	SOURCE[20];
	LUID	CARD;
	UINT32	TARGET;
	UINT32	MODE;
	UINT32	OUTPUT; /* 0 VGA, 4 DVI, 5 HDMI, 10 DISPLAYPORT */
	UINT32	REST[7];
	UINT32	FLAGS;
}	S_PORTS_PATH; /* 72 BYTES, AS DISPLAYCONFIG_PATH_INFO */

typedef LONG	(WINAPI *T_PORTS_SIZES)(UINT32, UINT32 *, UINT32 *);
typedef LONG	(WINAPI *T_PORTS_PATHS)(
	UINT32, UINT32 *, void *, UINT32 *, void *, void *
);

/* EACH OUTPUT ONCE, BY ITS KIND */
static void
	LOCALFUNCTION__PORTS_PATHS_READ(
		const S_PORTS_PATH *PATHS,
		UINT32 COUNT,
		S_PORTS_SEEN *SEEN
	)
{
	UINT32	AT;
	UINT32	BEFORE;

	for (AT = 0; AT < COUNT; AT++)
	{
		for (BEFORE = 0; BEFORE < AT; BEFORE++)
			if (
				(PATHS[BEFORE].TARGET == PATHS[AT].TARGET) &&
				(memcmp(&PATHS[BEFORE].CARD, &PATHS[AT].CARD, 8) == 0)
			)
				break ;

		if (BEFORE < AT)
			continue ;

		LOCALFUNCTION__PORTS_NOTE(
			SEEN->RESULT,
			"driver: output %lu, kind %lu\n",
			(unsigned long)PATHS[AT].TARGET,
			(unsigned long)PATHS[AT].OUTPUT
		);

		if (PATHS[AT].OUTPUT == 0)
			SEEN->DRIVER[PORTS_VGA]++;
		else if (PATHS[AT].OUTPUT == 4)
			SEEN->DRIVER[PORTS_DVI]++;
		else if (PATHS[AT].OUTPUT == 5)
			SEEN->DRIVER[PORTS_HDMI]++;
		else if (PATHS[AT].OUTPUT == 10)
			SEEN->DRIVER[PORTS_DP]++;
	}
}

static void
	LOCALFUNCTION__PORTS_PICTURE(S_PORTS_SEEN *SEEN)
{
	T_PORTS_SIZES	SIZES;
	T_PORTS_PATHS	READ;
	HMODULE			LIBRARY;
	S_PORTS_PATH	*PATHS;
	BYTE			*MODES;
	UINT32			PATH_COUNT;
	UINT32			MODE_COUNT;

	LIBRARY = GetModuleHandleW(L"user32.dll");
	SIZES = (T_PORTS_SIZES)(void (*)(void))GetProcAddress(
		LIBRARY,
		"GetDisplayConfigBufferSizes"
	);
	READ = (T_PORTS_PATHS)(void (*)(void))GetProcAddress(
		LIBRARY,
		"QueryDisplayConfig"
	);

	/* 1: ALL PATHS, NOT ONLY THE ONES IN USE */
	if (
		(SIZES == NULL) ||
		(READ == NULL) ||
		(SIZES(1, &PATH_COUNT, &MODE_COUNT) != ERROR_SUCCESS) ||
		(PATH_COUNT == 0) ||
		(PATH_COUNT > 20000) ||
		(MODE_COUNT > 20000)
	)
		return ;

	PATHS = (S_PORTS_PATH *)calloc(PATH_COUNT, sizeof(S_PORTS_PATH));
	MODES = (BYTE *)calloc(MODE_COUNT + 1, 64); /* DISPLAYCONFIG_MODE_INFO */

	if (
		(PATHS != NULL) &&
		(MODES != NULL) &&
		(READ(1, &PATH_COUNT, PATHS, &MODE_COUNT, MODES, NULL) ==
			ERROR_SUCCESS)
	)
		LOCALFUNCTION__PORTS_PATHS_READ(PATHS, PATH_COUNT, SEEN);

	free(PATHS);
	free(MODES);
}
/* **************************** [^] PICTURE [^] ***************************** */

/* ************************ [v] NETWORK AND SOUND [v] *********************** */
/* 1 = A CARD THAT IS NOT IN THE PC ITSELF: USB, BLUETOOTH, OR ONLY SOFTWARE */
static int
	LOCALFUNCTION__PORTS_NOT_INSIDE(const char *DEVICE)
{
	return (
		(DEVICE == NULL) ||
		(_strnicmp(DEVICE, "USB\\", 4) == 0) ||
		(_strnicmp(DEVICE, "BTH", 3) == 0) ||
		(_strnicmp(DEVICE, "ROOT\\", 5) == 0) ||
		(_strnicmp(DEVICE, "SWD\\", 4) == 0) ||
		(_strnicmp(DEVICE, "VMBUS\\", 6) == 0) ||
		(_strnicmp(DEVICE, "COMPOSITEBUS\\", 13) == 0)
	);
}

/* MSFT_NetAdapter: 1 AND 9 ARE WI-FI, 8 MOBILE, 10 BLUETOOTH */
static void
	LOCALFUNCTION__PORTS_CARD(IWbemClassObject *ROW, void *DATA)
{
	const unsigned long long	MEDIUM = WMI_NUMBER(ROW, L"NdisPhysicalMedium");
	char						*DEVICE;

	DEVICE = WMI_TEXT(ROW, L"PnPDeviceID");

	if (
		(MEDIUM != 1) &&
		((MEDIUM < 8) || (MEDIUM > 10)) &&
		!LOCALFUNCTION__PORTS_NOT_INSIDE(DEVICE)
	)
		((S_PORTS_SEEN *)DATA)->NETWORK++;

	free(DEVICE);
}

/* WINDOWS 7 HAS NO MSFT_NetAdapter: THE NAME SAYS WHAT IS WI-FI */
static void
	LOCALFUNCTION__PORTS_CARD_OLD(IWbemClassObject *ROW, void *DATA)
{
	char	*DEVICE;
	char	*NAME;

	DEVICE = WMI_TEXT(ROW, L"PNPDeviceID");
	NAME = WMI_TEXT(ROW, L"Name");

	if (
		(NAME != NULL) &&
		!LOCALFUNCTION__PORTS_NOT_INSIDE(DEVICE) &&
		!LOCALFUNCTION__PORTS_HAS(NAME, "Wireless") &&
		!LOCALFUNCTION__PORTS_HAS(NAME, "Wi-Fi") &&
		!LOCALFUNCTION__PORTS_HAS(NAME, "WiFi") &&
		!LOCALFUNCTION__PORTS_HAS(NAME, "WLAN") &&
		!LOCALFUNCTION__PORTS_HAS(NAME, "802.11") &&
		!LOCALFUNCTION__PORTS_HAS(NAME, "Virtual")
	)
		((S_PORTS_SEEN *)DATA)->NETWORK++;

	free(DEVICE);
	free(NAME);
}

/* A SOUND CARD WITH JACKS: NOT A MONITOR'S SOUND, NOT A HEADSET ON USB */
static void
	LOCALFUNCTION__PORTS_SOUND(IWbemClassObject *ROW, void *DATA)
{
	char	*NAME;
	char	*DEVICE;

	NAME = WMI_TEXT(ROW, L"Name");
	DEVICE = WMI_TEXT(ROW, L"PNPDeviceID");

	if (
		(NAME != NULL) &&
		!LOCALFUNCTION__PORTS_NOT_INSIDE(DEVICE) &&
		!LOCALFUNCTION__PORTS_HAS(NAME, "HDMI") &&
		!LOCALFUNCTION__PORTS_HAS(NAME, "Display") &&
		!LOCALFUNCTION__PORTS_HAS(NAME, "Ekran") && /* THE SAME, IN TURKISH */
		!LOCALFUNCTION__PORTS_HAS(NAME, "NVIDIA") &&
		!LOCALFUNCTION__PORTS_HAS(NAME, "Virtual")
	)
		((S_PORTS_SEEN *)DATA)->SOUND++;

	free(NAME);
	free(DEVICE);
}

static void
	LOCALFUNCTION__PORTS_COM(IWbemClassObject *ROW, void *DATA)
{
	char	*DEVICE;

	DEVICE = WMI_TEXT(ROW, L"PNPDeviceID");

	/* THE BOARD'S OWN, NOT A USB CONVERTER */
	if ((DEVICE != NULL) && (_strnicmp(DEVICE, "ACPI\\PNP05", 10) == 0))
		((S_PORTS_SEEN *)DATA)->SERIAL++;

	free(DEVICE);
}
/* ************************ [^] NETWORK AND SOUND [^] *********************** */

/* **************************** [v] TOGETHER [v] **************************** */
static void
	LOCALFUNCTION__PORTS_SET(
		S_PORTS *RESULT,
		int KIND,
		int COUNT,
		const char *FROM
	)
{
	RESULT->COUNT[KIND] = COUNT;
	RESULT->FROM[KIND] = FROM;
}

/* FROM WHAT EACH SOURCE SAW, THE ANSWER */
static void
	LOCALFUNCTION__PORTS_DECIDE(const S_PORTS_SEEN *SEEN, S_PORTS *RESULT)
{
	int			PICTURES;
	int			OUTPUTS;
	int			KIND;
	const char	*SURE;

	for (KIND = 0; KIND < PORTS_KINDS; KIND++)
		LOCALFUNCTION__PORTS_SET(RESULT, KIND, -1, "");

	/*
	 * USB: WHEN THE BOARD SAYS OF SOME PORTS THAT NOBODY CAN REACH THEM, IT
	 * TELLS THEM APART AND WINDOWS' COUNT IS THE RIGHT ONE. WHEN ALL OF THEM
	 * SEEM TO BE SOCKETS IT PROBABLY SAID NOTHING: THE BIOS' LIST FIRST, AND
	 * WITHOUT ONE THIS IS ALL THE CHIPSET COULD HAVE ("chip").
	 */
	if ((SEEN->USB_HUBS > 0) && (SEEN->USB_HIDDEN > 0))
	{
		/*
		 * A LAPTOP WITH USB 3 SOCKETS, AND EMPTY PORTS THAT ARE ONLY USB 2:
		 * SOME ARE A REAL SOCKET, SOME ARE FOR A CAMERA THIS MODEL LACKS. ALL
		 * THE OTHERS ARE THERE, OF THESE ONLY AS MANY AS A LAPTOP USUALLY HAS
		 */
		SURE = "windows";

		if (SEEN->LAPTOP && (SEEN->USB_FAST > 0) && (SEEN->USB_SLOW > 0))
		{
			SURE = "some";
			RESULT->USB_LEAST = SEEN->USB_A - SEEN->USB_SLOW;
		}

		LOCALFUNCTION__PORTS_SET(RESULT, PORTS_USB_A, SEEN->USB_A, SURE);
		LOCALFUNCTION__PORTS_SET(RESULT, PORTS_USB_C, SEEN->USB_C, "windows");
	}
	else if (SEEN->BIOS[PORTS_USB_A] + SEEN->BIOS[PORTS_USB_C] > 0)
	{
		LOCALFUNCTION__PORTS_SET(
			RESULT, PORTS_USB_A, SEEN->BIOS[PORTS_USB_A], "bios"
		);
		LOCALFUNCTION__PORTS_SET(
			RESULT, PORTS_USB_C, SEEN->BIOS[PORTS_USB_C], "bios"
		);
	}
	else if (SEEN->USB_A + SEEN->USB_C > 0)
	{
		LOCALFUNCTION__PORTS_SET(RESULT, PORTS_USB_A, SEEN->USB_A, "chip");
		LOCALFUNCTION__PORTS_SET(RESULT, PORTS_USB_C, SEEN->USB_C, "guess");
	}

	if (SEEN->NETWORK > 0)
		LOCALFUNCTION__PORTS_SET(RESULT, PORTS_RJ45, SEEN->NETWORK, "windows");
	else if (SEEN->BIOS_LISTED > 0)
		LOCALFUNCTION__PORTS_SET(
			RESULT, PORTS_RJ45, SEEN->BIOS[PORTS_RJ45], "bios"
		);

	PICTURES = 0;
	OUTPUTS = 0;

	for (KIND = PORTS_VGA; KIND <= PORTS_DVI; KIND++)
	{
		PICTURES += SEEN->BIOS[KIND];
		OUTPUTS += SEEN->DRIVER[KIND];
	}

	/* A GRAPHICS CARD PUT IN LATER IS NOT IN THE BIOS' LIST: THE DRIVER ADDS */
	for (KIND = PORTS_VGA; KIND <= PORTS_DVI; KIND++)
	{
		if (SEEN->BIOS[KIND] > 0)
			LOCALFUNCTION__PORTS_SET(RESULT, KIND, SEEN->BIOS[KIND], "bios");
		else if (SEEN->DRIVER[KIND] > 0)
			LOCALFUNCTION__PORTS_SET(RESULT, KIND, 1, "driver");
		else if (PICTURES > 0)
			LOCALFUNCTION__PORTS_SET(RESULT, KIND, 0, "bios");
		else if (OUTPUTS > 0)
			LOCALFUNCTION__PORTS_SET(RESULT, KIND, 0, "driver");

		/* A LAPTOP'S DISPLAYPORT GOES OUT OF ITS USB-C, A MONITOR ON IT TOO */
		if (
			(KIND == PORTS_DP) &&
			SEEN->LAPTOP &&
			(SEEN->BIOS[KIND] == 0) &&
			(RESULT->COUNT[PORTS_USB_C] > 0) &&
			(RESULT->COUNT[KIND] > 0)
		)
		{
			LOCALFUNCTION__PORTS_SET(RESULT, KIND, 0, "usb_c");
			continue ;
		}

		/* A MONITOR IS IN IT NOW, SO IT IS THERE */
		if (
			(SEEN->IN_USE[KIND] > 0) &&
			(SEEN->IN_USE[KIND] > RESULT->COUNT[KIND])
		)
			LOCALFUNCTION__PORTS_SET(
				RESULT, KIND, SEEN->IN_USE[KIND], "windows"
			);

		/*
		 * NO LAPTOP HAS TWO OF THESE: SOME BIOSES LIST ONE TWICE (TWO GRAPHICS
		 * CARDS), AND A SECOND MONITOR GOES THROUGH ITS USB-C
		 */
		if (SEEN->LAPTOP && (KIND != PORTS_DP) && (RESULT->COUNT[KIND] > 1))
			LOCALFUNCTION__PORTS_SET(RESULT, KIND, 1, "guess");
	}

	if (SEEN->BIOS_LISTED > 0)
		LOCALFUNCTION__PORTS_SET(
			RESULT, PORTS_SERIAL, SEEN->BIOS[PORTS_SERIAL], "bios"
		);
	else if (SEEN->SERIAL > 0)
		LOCALFUNCTION__PORTS_SET(RESULT, PORTS_SERIAL, SEEN->SERIAL, "guess");

	/* NO SOUND CARD, NO JACKS (A SERVER). THE NETWORK CARD: WMI DID ANSWER */
	if (SEEN->BIOS[PORTS_JACK] > 0)
		LOCALFUNCTION__PORTS_SET(
			RESULT, PORTS_JACK, SEEN->BIOS[PORTS_JACK], "bios"
		);
	else if ((SEEN->SOUND == 0) && (SEEN->NETWORK > 0))
		LOCALFUNCTION__PORTS_SET(RESULT, PORTS_JACK, 0, "windows");

	if (SEEN->BIOS[PORTS_RJ11] > 0)
		LOCALFUNCTION__PORTS_SET(
			RESULT, PORTS_RJ11, SEEN->BIOS[PORTS_RJ11], "bios"
		);
}

/*
 * EVERYTHING ABOVE. IN_USE: MONITORS CONNECTED NOW, BY KIND (PORTS_VGA ...).
 * LAPTOP: 1 WHEN IT IS ONE. THE CALLING THREAD MUST HAVE CALLED CoInitializeEx.
 */
static void
	PORTS_FIND(const int *IN_USE, int LAPTOP, S_PORTS *RESULT)
{
	S_PORTS_SEEN	*FOUND;
	int				AT;

	memset(RESULT, 0, sizeof(S_PORTS));
	FOUND = (S_PORTS_SEEN *)calloc(1, sizeof(S_PORTS_SEEN));

	if (FOUND == NULL)
	{
		for (AT = 0; AT < PORTS_KINDS; AT++)
			LOCALFUNCTION__PORTS_SET(RESULT, AT, -1, "");

		return ;
	}

	FOUND->RESULT = RESULT;
	FOUND->LAPTOP = LAPTOP;
	memcpy(FOUND->IN_USE, IN_USE, sizeof(FOUND->IN_USE));
	LOCALFUNCTION__PORTS_BIOS(FOUND);
	LOCALFUNCTION__PORTS_CLASSES(FOUND);
	LOCALFUNCTION__PORTS_USB(FOUND);
	LOCALFUNCTION__PORTS_PICTURE(FOUND);

	if (
		WMI_QUERY(
			L"ROOT\\StandardCimv2",
			L"SELECT PnPDeviceID, NdisPhysicalMedium FROM MSFT_NetAdapter "
			L"WHERE Virtual = FALSE AND ConnectorPresent = TRUE "
			L"AND Hidden = FALSE",
			&LOCALFUNCTION__PORTS_CARD,
			FOUND
		) == 0
	)
		WMI_QUERY(
			L"ROOT\\CIMV2",
			L"SELECT Name, PNPDeviceID FROM Win32_NetworkAdapter "
			L"WHERE PhysicalAdapter = TRUE",
			&LOCALFUNCTION__PORTS_CARD_OLD,
			FOUND
		);

	WMI_QUERY(
		L"ROOT\\CIMV2",
		L"SELECT Name, PNPDeviceID FROM Win32_SoundDevice",
		&LOCALFUNCTION__PORTS_SOUND,
		FOUND
	);
	WMI_QUERY(
		L"ROOT\\CIMV2",
		L"SELECT PNPDeviceID FROM Win32_SerialPort",
		&LOCALFUNCTION__PORTS_COM,
		FOUND
	);
	LOCALFUNCTION__PORTS_DECIDE(FOUND, RESULT);
	LOCALFUNCTION__PORTS_NOTE(
		RESULT,
		"network cards %d, sound cards %d, com ports %d, laptop %d\n",
		FOUND->NETWORK,
		FOUND->SOUND,
		FOUND->SERIAL,
		LAPTOP
	);

	for (AT = 0; AT < PORTS_KINDS; AT++)
		LOCALFUNCTION__PORTS_NOTE(
			RESULT,
			"= %s %d (%s), monitors in it %d\n",
			G_PORTS_NAMES[AT],
			RESULT->COUNT[AT],
			RESULT->FROM[AT],
			IN_USE[AT]
		);

	free(FOUND);
}
/* **************************** [^] TOGETHER [^] **************************** */

#endif /* !PORTS_H */
