/******************************************************************************\
# H - SPLASH                                     #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/27 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/27 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/

/*
 * WHAT IS ON THE SCREEN BEFORE THE PAGE IS: THE APP'S ICON WITH ELECTRONS
 * AROUND IT, WHERE THE MIDDLE OF THE WINDOW WILL BE.
 *
 * WEBVIEW2 TAKES A SECOND TO START AND THE LOOK FOR AN UPDATE ANOTHER ONE. THE
 * REAL WINDOW STAYS CLOAKED MEANWHILE (WINDOW.H): IT HAS NOTHING TO SHOW BUT A
 * BLACK SQUARE.
 *
 * - IT HAS A THREAD OF ITS OWN, SO IT NEVER STOPS WHILE MAIN() IS BUSY.
 * - EVERY PIXEL IS DRAWN HERE, INTO A LAYERED WINDOW THAT TAKES NO CLICK AND
 *   NO FOCUS.
 * - THE PAGE GOES ON FROM THE SAME PICTURE AT THE SAME MOMENT (SPLASH_TIME):
 *   scene_draw IN SCRIPT.JS DRAWS THE SAME ORBITS. CHANGE BOTH OR NONE.
 * - WHILE THE UPDATER'S OWN WINDOW IS THERE IT STEPS ASIDE.
 */

#ifndef SPLASH_H
#define SPLASH_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include <windows.h>
/******* "^^^^^^^^^"
 * typedef	BLENDFUNCTION;
 * typedef	BITMAPINFO;
 * BOOL		UpdateLayeredWindow(
 * 	HWND, HDC, POINT *, SIZE *, HDC, POINT *, COLORREF, BLENDFUNCTION *,
 * 	DWORD
 * );
 * HBITMAP	CreateDIBSection(
 * 	HDC, const BITMAPINFO *, UINT, void **, HANDLE, DWORD
 * );
 * int		GetDIBits(HDC, HBITMAP, UINT, UINT, LPVOID, LPBITMAPINFO, UINT);
 * BOOL		GetIconInfo(HICON, PICONINFO);
 */
#include <math.h>
/******* "^^^^^^"
 * double	sin(double);
 * double	cos(double);
 * double	sqrt(double);
 */
#include "SETTINGS.H"
/******* "^^^^^^^^^^"
 * static int	SETTINGS_WINDOW_LAST(RECT *, int *);
 * static int	SETTINGS_PAGE_HAS(const WCHAR *);
 */
/* **************************** [^] INCLUDES [^] **************************** */

#define SPLASH_CLASS L"QUANTUM_PLAN-SPLASH"
#define SPLASH_SIDE 240 /* THE PICTURE, IN PIXELS OF 96 DPI */
#define SPLASH_ICON 96 /* THE ICON IN THE MIDDLE OF IT */
#define SPLASH_SOURCE 256 /* THE SIZE THE ICON IS READ IN */
#define SPLASH_ORBITS 3
#define SPLASH_TRAIL 52 /* DOTS BEHIND AN ELECTRON */
#define SPLASH_RING 300 /* DOTS OF A FAINT RING */
#define SPLASH_TURN 1500.0 /* MS OF ONE TURN */
#define SPLASH_PI 3.14159265358979

struct	S_SPLASH
{
	HANDLE			THREAD;
	volatile LONG	X; /* ITS MIDDLE ON THE SCREEN */
	volatile LONG	Y;
	volatile LONG	END; /* GetTickCount() WHEN IT FADES. 0 = NOT YET */
	volatile LONG	BEGAN;
	volatile LONG	STILL; /* "ANIMATIONS" IS OFF: ONLY THE ICON */
	WCHAR			ASIDE[64]; /* THE CLASS OF A WINDOW IT MAKES ROOM FOR */
};

struct	S_SPLASH_PICTURE
{
	DWORD	*PIXELS; /* PREMULTIPLIED BGRA, FROM THE TOP */
	int		SIDE;
	double	SCALE; /* DPI / 96 */
	DWORD	*ICON; /* ICON_SIDE X ICON_SIDE, PREMULTIPLIED */
	int		ICON_SIDE; /* SPLASH_ICON AT ITS DPI */
};

static struct S_SPLASH	G_SPLASH;

/* **************************** [v] DRAWING [v] ***************************** */
/* A COLOUR (0XRRGGBB) OVER A PIXEL. ALPHA 0 - 1 */
static void
	LOCALFUNCTION__SPLASH_OVER(DWORD *PIXEL, DWORD COLOR, double ALPHA)
{
	const double	REST = 1.0 - ALPHA;
	DWORD			A;
	DWORD			R;
	DWORD			G;
	DWORD			B;

	A = (DWORD)(ALPHA * 255.0 + (double)(*PIXEL >> 24) * REST + 0.5);
	R = (DWORD)(
		ALPHA * ((COLOR >> 16) & 255) + ((*PIXEL >> 16) & 255) * REST + 0.5
	);
	G = (DWORD)(
		ALPHA * ((COLOR >> 8) & 255) + ((*PIXEL >> 8) & 255) * REST + 0.5
	);
	B = (DWORD)(ALPHA * (COLOR & 255) + (*PIXEL & 255) * REST + 0.5);
	*PIXEL = (A << 24) | (R << 16) | (G << 8) | B;
}

/* A ROUND DOT. SOFT 1: IT FADES FROM ITS MIDDLE OUT (A GLOW) */
static void
	LOCALFUNCTION__SPLASH_DOT(
		struct S_SPLASH_PICTURE *PICTURE,
		double X,
		double Y,
		double RADIUS,
		DWORD COLOR,
		double ALPHA,
		int SOFT
	)
{
	const int	LEFT = (int)(X - RADIUS - 1.0);
	const int	TOP = (int)(Y - RADIUS - 1.0);
	const int	RIGHT = (int)(X + RADIUS + 2.0);
	const int	BOTTOM = (int)(Y + RADIUS + 2.0);
	double		FAR_X;
	double		FAR_Y;
	double		HOW;
	int			AT_X;
	int			AT_Y;

	for (AT_Y = TOP; AT_Y <= BOTTOM; AT_Y++)
	{
		for (AT_X = LEFT; AT_X <= RIGHT; AT_X++)
		{
			if (
				(AT_X < 0) ||
				(AT_Y < 0) ||
				(AT_X >= PICTURE->SIDE) ||
				(AT_Y >= PICTURE->SIDE)
			)
				continue ;

			FAR_X = AT_X + 0.5 - X;
			FAR_Y = AT_Y + 0.5 - Y;
			HOW = sqrt(FAR_X * FAR_X + FAR_Y * FAR_Y);

			if (SOFT)
			{
				HOW = 1.0 - HOW / RADIUS;

				if (HOW > 0.0)
					HOW = HOW * HOW;
			}
			else
				HOW = RADIUS + 0.5 - HOW;

			if (HOW <= 0.0)
				continue ;

			if (HOW > 1.0)
				HOW = 1.0;

			LOCALFUNCTION__SPLASH_OVER(
				&PICTURE->PIXELS[AT_Y * PICTURE->SIDE + AT_X],
				COLOR,
				HOW * ALPHA
			);
		}
	}
}

/* THE ICON IN THE MIDDLE. HOW 1: ITS WHOLE SIZE, LESS WHILE IT COMES UP */
static void
	LOCALFUNCTION__SPLASH_ICON(
		struct S_SPLASH_PICTURE *PICTURE,
		double HOW,
		double ALPHA
	)
{
	const int	WHOLE = PICTURE->ICON_SIDE;
	const int	SIZE = (int)(WHOLE * HOW + 0.5);
	const int	LEFT = (PICTURE->SIDE - SIZE) / 2;
	const DWORD	KEEP = (DWORD)(ALPHA * 256.0 + 0.5);
	DWORD		*PIXEL;
	DWORD		FROM;
	DWORD		REST;
	int			X;
	int			Y;

	for (Y = 0; Y < SIZE; Y++)
	{
		for (X = 0; X < SIZE; X++)
		{
			FROM = PICTURE->ICON[(Y * WHOLE / SIZE) * WHOLE + X * WHOLE / SIZE];
			PIXEL = &PICTURE->PIXELS[(LEFT + Y) * PICTURE->SIDE + LEFT + X];
			REST = 256 - (((FROM >> 24) * KEEP) >> 8) * 256 / 255;

			/* TWO CHANNELS AT A TIME */
			*PIXEL =
				(
					(
						((FROM & 0X00FF00FF) * KEEP) +
						((*PIXEL & 0X00FF00FF) * REST)
					) >> 8 & 0X00FF00FF
				) |
				(
					(
						((FROM >> 8 & 0X00FF00FF) * KEEP) +
						((*PIXEL >> 8 & 0X00FF00FF) * REST)
					) & 0XFF00FF00
				);
		}
	}
}

/* THE ICON FROM SPLASH_SOURCE TO THE SIZE IT IS SHOWN IN, PREMULTIPLIED */
static DWORD *
	LOCALFUNCTION__SPLASH_ICON_FIT(const BYTE *SOURCE, int SIDE)
{
	const double	STEP = (double)SPLASH_SOURCE / SIDE;
	const BYTE		*FROM;
	DWORD			*ICON;
	double			SUM[4];
	int				X;
	int				Y;
	int				PART;
	int				AT_X;
	int				AT_Y;

	ICON = (DWORD *)malloc((size_t)SIDE * SIDE * sizeof(DWORD));

	for (Y = 0; (ICON != NULL) && (Y < SIDE); Y++)
	{
		for (X = 0; X < SIDE; X++)
		{
			SUM[0] = 0.0;
			SUM[1] = 0.0;
			SUM[2] = 0.0;
			SUM[3] = 0.0;

			/* THE MEAN OF 4 X 4 PLACES IN IT */
			for (PART = 0; PART < 16; PART++)
			{
				AT_X = (int)((X + (PART % 4 + 0.5) / 4.0) * STEP);
				AT_Y = (int)((Y + (PART / 4 + 0.5) / 4.0) * STEP);
				FROM = SOURCE + (AT_Y * SPLASH_SOURCE + AT_X) * 4;
				SUM[0] += FROM[0] * FROM[3] / 255.0;
				SUM[1] += FROM[1] * FROM[3] / 255.0;
				SUM[2] += FROM[2] * FROM[3] / 255.0;
				SUM[3] += FROM[3];
			}

			ICON[Y * SIDE + X] =
				((DWORD)(SUM[3] / 16.0 + 0.5) << 24) |
				((DWORD)(SUM[2] / 16.0 + 0.5) << 16) |
				((DWORD)(SUM[1] / 16.0 + 0.5) << 8) |
				(DWORD)(SUM[0] / 16.0 + 0.5);
		}
	}

	return (ICON);
}

/*
 * A PLACE ON AN ORBIT: AN ELLIPSE, TURNED A THIRD OF HALF A TURN MORE FOR EACH
 * ONE. RETURNS HOW NEAR IT IS: BELOW 0 IT IS BEHIND THE ICON
 */
static double
	LOCALFUNCTION__SPLASH_ORBIT(
		const struct S_SPLASH_PICTURE *PICTURE,
		int ORBIT,
		double ANGLE,
		double WIDE,
		double *X,
		double *Y
	)
{
	const double	TILT = ORBIT * SPLASH_PI / SPLASH_ORBITS;
	const double	ALONG = cos(ANGLE) * 98.0 * WIDE;
	const double	ACROSS = sin(ANGLE) * 33.0 * WIDE;
	const double	MIDDLE = PICTURE->SIDE / 2.0;

	*X = MIDDLE +
		(ALONG * cos(TILT) - ACROSS * sin(TILT)) * PICTURE->SCALE;
	*Y = MIDDLE +
		(ALONG * sin(TILT) + ACROSS * cos(TILT)) * PICTURE->SCALE;
	return (sin(ANGLE));
}

/* THE HALF OF THE RINGS AND ELECTRONS BEHIND THE ICON (FRONT 0) OR BEFORE IT */
static void
	LOCALFUNCTION__SPLASH_ORBITS(
		struct S_SPLASH_PICTURE *PICTURE,
		double TIME,
		double WIDE,
		int FRONT
	)
{
	const double	SCALE = PICTURE->SCALE;
	double			ANGLE;
	double			HOW;
	double			X;
	double			Y;
	DWORD			COLOR;
	int				ORBIT;
	int				DOT;

	for (ORBIT = 0; ORBIT < SPLASH_ORBITS; ORBIT++)
	{
		for (DOT = 0; DOT < SPLASH_RING; DOT++)
		{
			ANGLE = DOT * 2.0 * SPLASH_PI / SPLASH_RING;
			HOW = LOCALFUNCTION__SPLASH_ORBIT(
				PICTURE, ORBIT, ANGLE, WIDE, &X, &Y
			);

			if ((HOW >= 0.0) == FRONT)
				LOCALFUNCTION__SPLASH_DOT(
					PICTURE, X, Y, 0.9 * SCALE, 0XF5B731, 0.16 * WIDE, 0
				);
		}

		for (DOT = SPLASH_TRAIL; DOT >= 0; DOT--)
		{
			ANGLE = TIME / SPLASH_TURN * 2.0 * SPLASH_PI +
				ORBIT * 2.0 * SPLASH_PI / SPLASH_ORBITS - DOT * 0.025;
			HOW = LOCALFUNCTION__SPLASH_ORBIT(
				PICTURE, ORBIT, ANGLE, WIDE, &X, &Y
			);

			if ((HOW >= 0.0) != FRONT)
				continue ;

			HOW = 1.0 - (double)DOT / (SPLASH_TRAIL + 1);
			COLOR = 0XF5B731;

			/* THE ELECTRON ITSELF, WITH ITS GLOW */
			if (DOT == 0)
			{
				COLOR = 0XFFF3D0;
				LOCALFUNCTION__SPLASH_DOT(
					PICTURE, X, Y, 10.0 * SCALE, 0XF5B731, 0.55 * WIDE, 1
				);
			}

			LOCALFUNCTION__SPLASH_DOT(
				PICTURE,
				X,
				Y,
				(0.8 + 2.4 * HOW) * SCALE,
				COLOR,
				HOW * HOW * WIDE,
				0
			);
		}
	}
}

/* THE WHOLE PICTURE, TIME MS AFTER IT BEGAN */
static void
	LOCALFUNCTION__SPLASH_DRAW(struct S_SPLASH_PICTURE *PICTURE, double TIME)
{
	double	COMING;
	double	WIDE;

	memset(
		PICTURE->PIXELS,
		0,
		(size_t)PICTURE->SIDE * PICTURE->SIDE * sizeof(DWORD)
	);

	if (G_SPLASH.STILL)
	{
		LOCALFUNCTION__SPLASH_ICON(PICTURE, 1.0, 1.0);
		return ;
	}

	/* THE ICON COMES UP, THEN THE ELECTRONS LEAVE IT */
	COMING = TIME / 380.0;
	WIDE = (TIME - 160.0) / 560.0;

	if (COMING > 1.0)
		COMING = 1.0;

	if (WIDE < 0.0)
		WIDE = 0.0;
	else if (WIDE > 1.0)
		WIDE = 1.0;

	COMING = 1.0 - (1.0 - COMING) * (1.0 - COMING) * (1.0 - COMING);
	WIDE = 1.0 - (1.0 - WIDE) * (1.0 - WIDE) * (1.0 - WIDE);

	if (WIDE > 0.0)
		LOCALFUNCTION__SPLASH_ORBITS(PICTURE, TIME, WIDE, 0);

	LOCALFUNCTION__SPLASH_ICON(PICTURE, 0.72 + 0.28 * COMING, COMING);

	if (WIDE > 0.0)
		LOCALFUNCTION__SPLASH_ORBITS(PICTURE, TIME, WIDE, 1);
}

/* THE EXE'S ICON, SIDE PIXELS WIDE (free() IT). NULL: IT COULD NOT BE READ */
static DWORD *
	LOCALFUNCTION__SPLASH_ICON_READ(HDC SCREEN, int SIDE)
{
	BITMAPINFO	INFO;
	ICONINFO	PARTS;
	HICON		ICON;
	DWORD		*FITTED;
	BYTE		*PIXELS;
	int			LINES;

	ICON = (HICON)LoadImageW(
		GetModuleHandleW(NULL),
		MAKEINTRESOURCEW(1),
		IMAGE_ICON,
		SPLASH_SOURCE,
		SPLASH_SOURCE,
		LR_DEFAULTCOLOR
	);

	if (ICON == NULL)
		return (NULL);

	FITTED = NULL;

	if (GetIconInfo(ICON, &PARTS))
	{
		memset(&INFO, 0, sizeof(INFO));
		INFO.bmiHeader.biSize = sizeof(INFO.bmiHeader);
		INFO.bmiHeader.biWidth = SPLASH_SOURCE;
		INFO.bmiHeader.biHeight = -SPLASH_SOURCE;
		INFO.bmiHeader.biPlanes = 1;
		INFO.bmiHeader.biBitCount = 32;
		INFO.bmiHeader.biCompression = BI_RGB;
		PIXELS = (BYTE *)calloc(SPLASH_SOURCE * SPLASH_SOURCE, 4);
		LINES = 0;

		if (PIXELS != NULL)
			LINES = GetDIBits(
				SCREEN,
				PARTS.hbmColor,
				0,
				SPLASH_SOURCE,
				PIXELS,
				&INFO,
				DIB_RGB_COLORS
			);

		if (LINES != 0)
			FITTED = LOCALFUNCTION__SPLASH_ICON_FIT(PIXELS, SIDE);

		free(PIXELS);
		DeleteObject(PARTS.hbmColor);
		DeleteObject(PARTS.hbmMask);
	}

	DestroyIcon(ICON);
	return (FITTED);
}
/* **************************** [^] DRAWING [^] ***************************** */

/* ***************************** [v] WINDOW [v] ***************************** */
/* 1 = THE WINDOW IT MAKES ROOM FOR IS THERE, AND OURS */
static int
	LOCALFUNCTION__SPLASH_ASIDE(void)
{
	HWND	OTHER;
	DWORD	OWNER;

	if (G_SPLASH.ASIDE[0] == L'\0')
		return (0);

	OTHER = FindWindowW(G_SPLASH.ASIDE, NULL);

	if ((OTHER == NULL) || !IsWindowVisible(OTHER))
		return (0);

	OWNER = 0;
	GetWindowThreadProcessId(OTHER, &OWNER);
	return (OWNER == GetCurrentProcessId());
}

/* PICTURE AFTER PICTURE, UNTIL SPLASH_END */
static void
	LOCALFUNCTION__SPLASH_RUN(
		HWND WINDOW,
		HDC SCREEN,
		HDC MEMORY,
		struct S_SPLASH_PICTURE *PICTURE
	)
{
	typedef HRESULT	(WINAPI *T_FLUSH)(void);
	const HMODULE	DWM = LoadLibraryW(L"dwmapi.dll");
	T_FLUSH			FLUSH;
	BLENDFUNCTION	BLEND;
	POINT			PLACE;
	POINT			ZERO;
	SIZE			SIDE;
	MSG				MESSAGE;
	double			SEEN;
	LONG			LEFT;

	FLUSH = NULL;

	if (DWM != NULL)
		FLUSH = (T_FLUSH)(void *)GetProcAddress(DWM, "DwmFlush");

	memset(&BLEND, 0, sizeof(BLEND));
	BLEND.BlendOp = AC_SRC_OVER;
	BLEND.AlphaFormat = AC_SRC_ALPHA;
	ZERO.x = 0;
	ZERO.y = 0;
	SIDE.cx = PICTURE->SIDE;
	SIDE.cy = PICTURE->SIDE;
	SEEN = 1.0;

	for (;;)
	{
		while (PeekMessageW(&MESSAGE, NULL, 0, 0, PM_REMOVE))
			DispatchMessageW(&MESSAGE);

		LEFT = 90;

		if (G_SPLASH.END != 0)
			LEFT = 90 - ((LONG)GetTickCount() - G_SPLASH.END);

		if (LEFT <= 0)
			return ;

		if (LEFT > 90)
			LEFT = 90;

		if (LOCALFUNCTION__SPLASH_ASIDE())
			SEEN -= 0.12;
		else
			SEEN += 0.12;

		if (SEEN > 1.0)
			SEEN = 1.0;
		else if (SEEN < 0.0)
			SEEN = 0.0;

		LOCALFUNCTION__SPLASH_DRAW(
			PICTURE,
			(double)((LONG)GetTickCount() - G_SPLASH.BEGAN)
		);
		GdiFlush();
		BLEND.SourceConstantAlpha = (BYTE)(255.0 * SEEN * LEFT / 90.0);
		PLACE.x = G_SPLASH.X - PICTURE->SIDE / 2;
		PLACE.y = G_SPLASH.Y - PICTURE->SIDE / 2;
		UpdateLayeredWindow(
			WINDOW,
			SCREEN,
			&PLACE,
			&SIDE,
			MEMORY,
			&ZERO,
			0,
			&BLEND,
			ULW_ALPHA
		);

		if (!IsWindowVisible(WINDOW))
			ShowWindow(WINDOW, SW_SHOWNOACTIVATE);

		/* THE NEXT ONE WITH THE NEXT PICTURE OF THE SCREEN */
		if ((FLUSH == NULL) || FAILED(FLUSH()))
			Sleep(15);
	}
}

static DWORD WINAPI
	LOCALFUNCTION__SPLASH_THREAD(LPVOID PARAMETER)
{
	struct S_SPLASH_PICTURE	PICTURE;
	WNDCLASSEXW				CLASS;
	BITMAPINFO				INFO;
	HBITMAP					BITMAP;
	HGDIOBJ					OLD;
	HWND					WINDOW;
	HDC						SCREEN;
	HDC						MEMORY;
	void					*PIXELS;

	(void)PARAMETER;
	memset(&CLASS, 0, sizeof(CLASS));
	CLASS.cbSize = sizeof(CLASS);
	CLASS.lpfnWndProc = &DefWindowProcW;
	CLASS.hInstance = GetModuleHandleW(NULL);
	CLASS.lpszClassName = SPLASH_CLASS;
	RegisterClassExW(&CLASS);
	WINDOW = CreateWindowExW(
		WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW |
			WS_EX_NOACTIVATE | WS_EX_TOPMOST,
		SPLASH_CLASS,
		L"",
		WS_POPUP,
		G_SPLASH.X,
		G_SPLASH.Y,
		1,
		1,
		NULL,
		NULL,
		CLASS.hInstance,
		NULL
	);

	if (WINDOW == NULL)
		return (0);

	SCREEN = GetDC(NULL);
	MEMORY = CreateCompatibleDC(SCREEN);
	PICTURE.SCALE = webview_window_dpi(WINDOW) / 96.0;
	PICTURE.SIDE = (int)(SPLASH_SIDE * PICTURE.SCALE);
	PICTURE.ICON_SIDE = (int)(SPLASH_ICON * PICTURE.SCALE);
	PICTURE.ICON = LOCALFUNCTION__SPLASH_ICON_READ(SCREEN, PICTURE.ICON_SIDE);
	memset(&INFO, 0, sizeof(INFO));
	INFO.bmiHeader.biSize = sizeof(INFO.bmiHeader);
	INFO.bmiHeader.biWidth = PICTURE.SIDE;
	INFO.bmiHeader.biHeight = -PICTURE.SIDE;
	INFO.bmiHeader.biPlanes = 1;
	INFO.bmiHeader.biBitCount = 32;
	INFO.bmiHeader.biCompression = BI_RGB;
	PIXELS = NULL;
	BITMAP = CreateDIBSection(MEMORY, &INFO, DIB_RGB_COLORS, &PIXELS, NULL, 0);
	PICTURE.PIXELS = (DWORD *)PIXELS;

	if ((BITMAP != NULL) && (PIXELS != NULL) && (PICTURE.ICON != NULL))
	{
		OLD = SelectObject(MEMORY, BITMAP);
		LOCALFUNCTION__SPLASH_RUN(WINDOW, SCREEN, MEMORY, &PICTURE);
		SelectObject(MEMORY, OLD);
	}

	if (BITMAP != NULL)
		DeleteObject(BITMAP);

	free(PICTURE.ICON);
	DeleteDC(MEMORY);
	ReleaseDC(NULL, SCREEN);
	DestroyWindow(WINDOW);
	return (0);
}
/* ***************************** [^] WINDOW [^] ***************************** */

/* ****************************** [v] API [v] ******************************* */
/* ITS MIDDLE IS THE MIDDLE OF THIS WINDOW FROM NOW ON */
static void
	SPLASH_OVER(HWND WINDOW)
{
	RECT	PLACE;

	if (!GetWindowRect(WINDOW, &PLACE))
		return ;

	G_SPLASH.X = (PLACE.left + PLACE.right) / 2;
	G_SPLASH.Y = (PLACE.top + PLACE.bottom) / 2;
}

/*
 * AT ONCE, BEFORE THERE IS A WINDOW: WHERE IT WAS LAST TIME, ELSE THE MIDDLE OF
 * THE SCREEN. ASIDE: THE CLASS OF A WINDOW OF OURS IT MAKES ROOM FOR
 */
static void
	SPLASH_START(const WCHAR *ASIDE)
{
	RECT		PLACE;
	MONITORINFO	INFO;
	HMONITOR	MONITOR;
	int			MAXIMIZED;

	SetRect(&PLACE, 0, 0, 0, 0);
	MAXIMIZED = 0;
	MONITOR = NULL;

	if (SETTINGS_WINDOW_LAST(&PLACE, &MAXIMIZED))
		MONITOR = MonitorFromRect(&PLACE, MONITOR_DEFAULTTONULL);

	INFO.cbSize = sizeof(INFO);

	/* NO PLACE, ONE ON A SCREEN THAT IS GONE, OR ALL OF ITS SCREEN */
	if ((MONITOR == NULL) || MAXIMIZED)
	{
		MONITOR = MonitorFromRect(&PLACE, MONITOR_DEFAULTTOPRIMARY);

		if (GetMonitorInfoW(MONITOR, &INFO))
			PLACE = INFO.rcWork;
	}

	G_SPLASH.X = (PLACE.left + PLACE.right) / 2;
	G_SPLASH.Y = (PLACE.top + PLACE.bottom) / 2;
	G_SPLASH.END = 0;
	G_SPLASH.BEGAN = (LONG)GetTickCount();
	G_SPLASH.STILL = SETTINGS_PAGE_HAS(L"\"motion\":false");
	lstrcpynW(G_SPLASH.ASIDE, ASIDE, 64);
	G_SPLASH.THREAD =
		CreateThread(NULL, 0, &LOCALFUNCTION__SPLASH_THREAD, NULL, 0, NULL);
}

/* MS SINCE IT BEGAN: WHERE ITS ELECTRONS ARE */
static LONG
	SPLASH_TIME(void)
{
	return ((LONG)GetTickCount() - G_SPLASH.BEGAN);
}

/* IT FADES AFTER WAIT MS. WAIT 0: IT IS GONE WHEN THIS RETURNS */
static void
	SPLASH_END(DWORD WAIT)
{
	if (G_SPLASH.THREAD == NULL)
		return ;

	/* 0 MEANS "NOT YET": NEVER THAT */
	G_SPLASH.END = (LONG)(GetTickCount() + WAIT) | 1;

	if (WAIT == 0)
	{
		G_SPLASH.END = (LONG)(GetTickCount() - 1000) | 1;
		WaitForSingleObject(G_SPLASH.THREAD, 500);
	}

	CloseHandle(G_SPLASH.THREAD);
	G_SPLASH.THREAD = NULL;
}
/* ****************************** [^] API [^] ******************************* */

#endif /* !SPLASH_H */
