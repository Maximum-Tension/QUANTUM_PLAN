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
 * IT STARTS FROM THE ICON THAT WAS CLICKED (ORIGIN.H): A COPY OF ITS CORE
 * LEAVES IT, FLIES TO THE MIDDLE, AND THE NEW ICON GROWS OUT OF IT.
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
 * double	fabs(double);
 * double	floor(double);
 * double	ceil(double);
 */
#include "ORIGIN.H"
/******* "^^^^^^^^"
 * #define ORIGIN_CORE_X
 * #define ORIGIN_CORE_Y
 * #define ORIGIN_CORE_WIDE
 * struct S_ORIGIN;
 * static void	ORIGIN_FIND(
 * 	HDC, const BYTE *, int, double, struct S_ORIGIN *
 * );
 */
#include "SETTINGS.H"
/******* "^^^^^^^^^^"
 * static int	SETTINGS_WINDOW_LAST(RECT *, int *);
 * static int	SETTINGS_PAGE_HAS(const WCHAR *);
 */
/* **************************** [^] INCLUDES [^] **************************** */

#define SPLASH_CLASS L"QUANTUM_PLAN-SPLASH"
#define SPLASH_SIDE 240 /* THE PICTURE, IN PIXELS OF 96 DPI */
#define SPLASH_FIELD 640 /* THE MOST IT TAKES WHILE THE CORE FLIES */
#define SPLASH_ICON 96 /* THE ICON IN THE MIDDLE OF IT */
#define SPLASH_SOURCE 256 /* THE SIZE THE ICON IS READ IN */
#define SPLASH_ORBITS 3
#define SPLASH_TRAIL 52 /* DOTS BEHIND AN ELECTRON */
#define SPLASH_RING 300 /* DOTS OF A FAINT RING */
#define SPLASH_TURN 1500.0 /* MS OF ONE TURN */
#define SPLASH_LIFT 120.0 /* MS THE CORE GLOWS BEFORE IT LEAVES ITS ICON */
#define SPLASH_BUILD 300.0 /* MS THE NEW ICON NEEDS TO GROW */
#define SPLASH_WHOLE 480.0 /* MS AFTER IT LANDED EVERYTHING IS THERE */
#define SPLASH_COMET 130 /* DOTS BEHIND THE FLYING CORE */
#define SPLASH_COMET_MS 150.0 /* HOW LONG THEY STAY */
#define SPLASH_PI 3.14159265358979

struct	S_SPLASH
{
	HANDLE			THREAD;
	volatile LONG	X; /* ITS MIDDLE ON THE SCREEN */
	volatile LONG	Y;
	volatile LONG	END; /* SPLASH_NOW() WHEN IT FADES. 0 = NOT YET */
	volatile LONG	BEGAN;
	volatile LONG	WHOLE; /* WHEN EVERYTHING IS THERE. 0 = NOT KNOWN YET */
	volatile LONG	STILL; /* "ANIMATIONS" IS OFF: ONLY THE ICON */
	int				CLICKED; /* STARTED BY SOMEONE: THE MOUSE TELLS WHERE */
	POINT			MOUSE;
	WCHAR			ASIDE[64]; /* THE CLASS OF A WINDOW IT MAKES ROOM FOR */
};

struct	S_SPLASH_PICTURE
{
	DWORD			*PIXELS; /* PREMULTIPLIED BGRA, FROM THE TOP */
	int				ROW; /* PIXELS IN ONE OF ITS LINES, AND HOW MANY LINES */
	/* THE PART OF IT THAT IS USED NOW, AND WHERE THAT IS ON THE SCREEN */
	int				WIDE;
	int				HIGH;
	int				LEFT;
	int				TOP;
	double			MIDDLE_X; /* OF THE NEW ICON, IN THE PICTURE */
	double			MIDDLE_Y;
	double			SCALE; /* DPI / 96 */
	DWORD			*ICON; /* ICON_SIDE X ICON_SIDE, PREMULTIPLIED */
	int				ICON_SIDE; /* SPLASH_ICON AT ITS DPI */
	BYTE			*SOURCE; /* THE ICON AS IT WAS READ, BGRA */
	struct S_ORIGIN	ORIGIN;
	double			FLIGHT; /* MS OF THE FLIGHT. 0: THERE IS NONE */
	LONG			LEAVES; /* WHEN THE CORE BEGINS TO GLOW */
};

static struct S_SPLASH	G_SPLASH;

/* MS OF A CLOCK THAT DOES NOT GO IN STEPS OF 16 (GetTickCount DOES) */
static LONG
	LOCALFUNCTION__SPLASH_NOW(void)
{
	LARGE_INTEGER	COUNT;
	LARGE_INTEGER	SECOND;

	QueryPerformanceCounter(&COUNT);
	QueryPerformanceFrequency(&SECOND);
	return ((LONG)(COUNT.QuadPart / (SECOND.QuadPart / 1000)));
}

/* HOW FAR IN A TIME: 0 BEFORE IT, 1 AFTER IT */
static double
	LOCALFUNCTION__SPLASH_PART(double TIME, double FROM, double LENGTH)
{
	if (TIME <= FROM)
		return (0.0);

	if (TIME >= FROM + LENGTH)
		return (1.0);

	return ((TIME - FROM) / LENGTH);
}

/* FAST AT FIRST, SOFT AT THE END */
static double
	LOCALFUNCTION__SPLASH_SOFT(double PART)
{
	return (1.0 - (1.0 - PART) * (1.0 - PART) * (1.0 - PART));
}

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
				(AT_X >= PICTURE->WIDE) ||
				(AT_Y >= PICTURE->HIGH)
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
				&PICTURE->PIXELS[AT_Y * PICTURE->ROW + AT_X],
				COLOR,
				HOW * ALPHA
			);
		}
	}
}

/* A CIRCLE THAT GETS WIDER AND THINNER: SOMETHING LEFT, OR ARRIVED */
static void
	LOCALFUNCTION__SPLASH_WAVE(
		struct S_SPLASH_PICTURE *PICTURE,
		double X,
		double Y,
		double RADIUS,
		double THICK,
		double ALPHA
	)
{
	double	FAR_X;
	double	FAR_Y;
	double	HOW;
	int		AT_X;
	int		AT_Y;

	for (AT_Y = 0; AT_Y < PICTURE->HIGH; AT_Y++)
	{
		FAR_Y = AT_Y + 0.5 - Y;

		if (fabs(FAR_Y) > RADIUS + THICK)
			continue ;

		for (AT_X = 0; AT_X < PICTURE->WIDE; AT_X++)
		{
			FAR_X = AT_X + 0.5 - X;

			if (fabs(FAR_X) > RADIUS + THICK)
				continue ;

			HOW = 1.0 -
				fabs(sqrt(FAR_X * FAR_X + FAR_Y * FAR_Y) - RADIUS) / THICK;

			if (HOW > 0.0)
				LOCALFUNCTION__SPLASH_OVER(
					&PICTURE->PIXELS[AT_Y * PICTURE->ROW + AT_X],
					0XF5B731,
					HOW * ALPHA
				);
		}
	}
}

/*
 * THE CORE BY ITSELF, CUT OUT OF THE ICON, IN ANY SIZE. HEAT 0 - 1: HOW MUCH IT
 * GLOWS
 */
static void
	LOCALFUNCTION__SPLASH_CORE(
		struct S_SPLASH_PICTURE *PICTURE,
		double X,
		double Y,
		double RADIUS,
		double HEAT
	)
{
	const double	STEP = SPLASH_SOURCE * ORIGIN_CORE_WIDE / 2.0 / RADIUS;
	const BYTE		*FROM;
	double			FAR_X;
	double			FAR_Y;
	double			HOW;
	int				AT_X;
	int				AT_Y;
	int				FROM_X;
	int				FROM_Y;

	LOCALFUNCTION__SPLASH_DOT(
		PICTURE,
		X,
		Y,
		RADIUS * 2.2 + 14.0 * PICTURE->SCALE * HEAT,
		0XF5B731,
		0.6 * HEAT,
		1
	);

	for (AT_Y = (int)(Y - RADIUS) - 1; AT_Y <= (int)(Y + RADIUS) + 1; AT_Y++)
	{
		for (
			AT_X = (int)(X - RADIUS) - 1;
			AT_X <= (int)(X + RADIUS) + 1;
			AT_X++
		)
		{
			FAR_X = AT_X + 0.5 - X;
			FAR_Y = AT_Y + 0.5 - Y;
			HOW = RADIUS + 0.5 - sqrt(FAR_X * FAR_X + FAR_Y * FAR_Y);

			if (
				(HOW <= 0.0) ||
				(AT_X < 0) ||
				(AT_Y < 0) ||
				(AT_X >= PICTURE->WIDE) ||
				(AT_Y >= PICTURE->HIGH)
			)
				continue ;

			if (HOW > 1.0)
				HOW = 1.0;

			/* A LITTLE INSIDE ITS RIM: THE DARK LINE AROUND IT STAYS THERE */
			FROM_X = (int)(SPLASH_SOURCE * ORIGIN_CORE_X + FAR_X * STEP * 0.9);
			FROM_Y = (int)(SPLASH_SOURCE * ORIGIN_CORE_Y + FAR_Y * STEP * 0.9);
			FROM = PICTURE->SOURCE + (FROM_Y * SPLASH_SOURCE + FROM_X) * 4;
			LOCALFUNCTION__SPLASH_OVER(
				&PICTURE->PIXELS[AT_Y * PICTURE->ROW + AT_X],
				((DWORD)FROM[2] << 16) | ((DWORD)FROM[1] << 8) | FROM[0],
				HOW
			);
		}
	}

	/* WHITE HOT IN ITS MIDDLE */
	LOCALFUNCTION__SPLASH_DOT(
		PICTURE, X, Y, RADIUS * 1.1, 0XFFF8E6, 0.75 * HEAT, 1
	);
}

/*
 * THE NEW ICON IN THE MIDDLE. IT GROWS OUT OF ITS CORE: ONLY WHAT IS NEARER TO
 * IT THAN REACH IS THERE (BELOW 0: ALL OF IT)
 */
static void
	LOCALFUNCTION__SPLASH_ICON(struct S_SPLASH_PICTURE *PICTURE, double REACH)
{
	const int		SIDE = PICTURE->ICON_SIDE;
	const int		LEFT = (int)(PICTURE->MIDDLE_X - SIDE / 2.0);
	const int		TOP = (int)(PICTURE->MIDDLE_Y - SIDE / 2.0);
	const double	SOFT = 14.0 * PICTURE->SCALE;
	DWORD			*PIXEL;
	DWORD			FROM;
	DWORD			KEEP;
	DWORD			REST;
	double			FAR_X;
	double			FAR_Y;
	double			HOW;
	int				X;
	int				Y;

	for (Y = 0; Y < SIDE; Y++)
	{
		for (X = 0; X < SIDE; X++)
		{
			KEEP = 256;

			if (REACH >= 0.0)
			{
				FAR_X = X + 0.5 - SIDE * ORIGIN_CORE_X;
				FAR_Y = Y + 0.5 - SIDE * ORIGIN_CORE_Y;
				HOW = (REACH - sqrt(FAR_X * FAR_X + FAR_Y * FAR_Y)) / SOFT;

				if (HOW <= 0.0)
					continue ;

				if (HOW < 1.0)
					KEEP = (DWORD)(HOW * 256.0);
			}

			if (
				(LEFT + X < 0) ||
				(TOP + Y < 0) ||
				(LEFT + X >= PICTURE->WIDE) ||
				(TOP + Y >= PICTURE->HIGH)
			)
				continue ;

			FROM = PICTURE->ICON[Y * SIDE + X];
			PIXEL = &PICTURE->PIXELS[(TOP + Y) * PICTURE->ROW + LEFT + X];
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

	*X = PICTURE->MIDDLE_X +
		(ALONG * cos(TILT) - ACROSS * sin(TILT)) * PICTURE->SCALE;
	*Y = PICTURE->MIDDLE_Y +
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

/*
 * WHERE THE FLYING CORE IS ON THE SCREEN. PART 0 IS ITS OLD ICON, 1 THE NEW
 * ONE. IT TAKES OFF AND LANDS SOFTLY, AND THE WAY IS A BOW: STRAIGHT LOOKS DEAD
 */
static void
	LOCALFUNCTION__SPLASH_WAY(
		const struct S_SPLASH_PICTURE *PICTURE,
		double PART,
		double *X,
		double *Y
	)
{
	const double	TO_X = G_SPLASH.X;
	const double	TO_Y = G_SPLASH.Y +
		PICTURE->ICON_SIDE * (ORIGIN_CORE_Y - 0.5);
	const double	ALONG_X = TO_X - PICTURE->ORIGIN.X;
	const double	ALONG_Y = TO_Y - PICTURE->ORIGIN.Y;
	double			HOW;
	double			BOW;

	if (PART < 0.5)
		HOW = 4.0 * PART * PART * PART;
	else
		HOW = 1.0 - 4.0 * (1.0 - PART) * (1.0 - PART) * (1.0 - PART);

	/* ALWAYS UPWARDS: TO THE LEFT OF THE WAY OR TO THE RIGHT OF IT */
	BOW = 4.0 * HOW * (1.0 - HOW) * 0.16;

	if (ALONG_X < 0.0)
		BOW = -BOW;

	*X = PICTURE->ORIGIN.X + ALONG_X * HOW + ALONG_Y * BOW;
	*Y = PICTURE->ORIGIN.Y + ALONG_Y * HOW - ALONG_X * BOW;
}

/*
 * THE PART OF THE SCREEN THE PICTURE HAS TO COVER NOW, TIME MS AFTER THE CORE
 * BEGAN TO GLOW. RETURNS HOW MANY DOTS OF ITS TAIL FIT IN
 */
static int
	LOCALFUNCTION__SPLASH_FRAME(struct S_SPLASH_PICTURE *PICTURE, double TIME)
{
	const double	LANDS = SPLASH_LIFT + PICTURE->FLIGHT;
	const double	ROOM = 34.0 * PICTURE->SCALE;
	const double	HALF = SPLASH_SIDE / 2.0 * PICTURE->SCALE;
	double			LEFT;
	double			TOP;
	double			RIGHT;
	double			BOTTOM;
	double			AROUND;
	double			BACK;
	double			X;
	double			Y;
	int				DOT;

	LEFT = G_SPLASH.X - HALF;
	TOP = G_SPLASH.Y - HALF;
	RIGHT = G_SPLASH.X + HALF;
	BOTTOM = G_SPLASH.Y + HALF;
	DOT = 0;

	if ((PICTURE->FLIGHT > 0.0) && (TIME < LANDS + SPLASH_COMET_MS))
	{
		for (; DOT < SPLASH_COMET; DOT++)
		{
			BACK = TIME - DOT * SPLASH_COMET_MS / SPLASH_COMET;
			LOCALFUNCTION__SPLASH_WAY(
				PICTURE,
				LOCALFUNCTION__SPLASH_PART(BACK, SPLASH_LIFT, PICTURE->FLIGHT),
				&X,
				&Y
			);
			AROUND = ROOM;

			/* THE WAVE AROUND THE OLD ICON */
			if (BACK < SPLASH_LIFT + 160.0)
				AROUND += 40.0 * PICTURE->SCALE;

			if ((DOT == 0) && (TIME < LANDS))
			{
				LEFT = X - AROUND;
				TOP = Y - AROUND;
				RIGHT = X + AROUND;
				BOTTOM = Y + AROUND;
			}

			if (
				(max(RIGHT, X + AROUND) - min(LEFT, X - AROUND) >=
					PICTURE->ROW - 2) ||
				(max(BOTTOM, Y + AROUND) - min(TOP, Y - AROUND) >=
					PICTURE->ROW - 2)
			)
				break ;

			LEFT = min(LEFT, X - AROUND);
			TOP = min(TOP, Y - AROUND);
			RIGHT = max(RIGHT, X + AROUND);
			BOTTOM = max(BOTTOM, Y + AROUND);
		}
	}

	PICTURE->LEFT = (int)floor(LEFT);
	PICTURE->TOP = (int)floor(TOP);
	PICTURE->WIDE = min((int)ceil(RIGHT) - PICTURE->LEFT, PICTURE->ROW);
	PICTURE->HIGH = min((int)ceil(BOTTOM) - PICTURE->TOP, PICTURE->ROW);
	PICTURE->MIDDLE_X = G_SPLASH.X - PICTURE->LEFT;
	PICTURE->MIDDLE_Y = G_SPLASH.Y - PICTURE->TOP;
	return (DOT);
}

/* THE CORE ON ITS WAY, AND ITS TAIL OF THAT MANY DOTS */
static void
	LOCALFUNCTION__SPLASH_FLY(
		struct S_SPLASH_PICTURE *PICTURE,
		double TIME,
		int TAIL
	)
{
	const double	SCALE = PICTURE->SCALE;
	const double	LANDS = SPLASH_LIFT + PICTURE->FLIGHT;
	const double	NEW = PICTURE->ICON_SIDE * ORIGIN_CORE_WIDE / 2.0;
	double			OLD;
	double			PART;
	double			HOW;
	double			X;
	double			Y;
	int				DOT;

	OLD = PICTURE->ORIGIN.SIZE * ORIGIN_CORE_WIDE / 2.0;

	/* IT COMES OUT OF THE MOUSE THEN */
	if (OLD < 1.0)
		OLD = 1.0;

	for (DOT = TAIL - 1; DOT > 0; DOT--)
	{
		PART = LOCALFUNCTION__SPLASH_PART(
			TIME - DOT * SPLASH_COMET_MS / SPLASH_COMET,
			SPLASH_LIFT,
			PICTURE->FLIGHT
		);

		/* NOTHING STAYS BEHIND BEFORE IT LEAVES, OR AFTER IT LANDED */
		if ((PART <= 0.0) || (PART >= 1.0))
			continue ;

		LOCALFUNCTION__SPLASH_WAY(PICTURE, PART, &X, &Y);
		HOW = 1.0 - (double)DOT / SPLASH_COMET;
		HOW = HOW * HOW;

		/* A SOFT ORANGE LIGHT, AND A THIN HOT LINE IN IT */
		LOCALFUNCTION__SPLASH_DOT(
			PICTURE,
			X - PICTURE->LEFT,
			Y - PICTURE->TOP,
			(2.5 + 11.0 * HOW) * SCALE,
			0XF08A2B,
			0.13 * HOW,
			1
		);
		LOCALFUNCTION__SPLASH_DOT(
			PICTURE,
			X - PICTURE->LEFT,
			Y - PICTURE->TOP,
			(0.5 + 3.0 * HOW) * SCALE,
			0XFFD27A,
			0.16 * HOW,
			0
		);
	}

	if (TIME >= LANDS)
		return ;

	PART = LOCALFUNCTION__SPLASH_PART(TIME, SPLASH_LIFT, PICTURE->FLIGHT);
	HOW = LOCALFUNCTION__SPLASH_SOFT(
		LOCALFUNCTION__SPLASH_PART(TIME, 0.0, SPLASH_LIFT)
	);

	/* THE OLD ICON LETS IT GO */
	X = LOCALFUNCTION__SPLASH_PART(TIME, 20.0, SPLASH_LIFT + 140.0);

	if ((X > 0.0) && (X < 1.0))
		LOCALFUNCTION__SPLASH_WAVE(
			PICTURE,
			PICTURE->ORIGIN.X - PICTURE->LEFT,
			PICTURE->ORIGIN.Y - PICTURE->TOP,
			OLD + (max(PICTURE->ORIGIN.SIZE * 0.3, 14.0 * SCALE) + 10.0) *
				LOCALFUNCTION__SPLASH_SOFT(X),
			(1.0 + 3.0 * (1.0 - X)) * SCALE,
			0.7 * (1.0 - X)
		);

	LOCALFUNCTION__SPLASH_WAY(PICTURE, PART, &X, &Y);
	LOCALFUNCTION__SPLASH_CORE(
		PICTURE,
		X - PICTURE->LEFT,
		Y - PICTURE->TOP,
		OLD + (NEW - OLD) * PART + 3.5 * SCALE * HOW * (1.0 - PART * PART),
		HOW
	);
}

/* THE WHOLE PICTURE, AT A TIME OF LOCALFUNCTION__SPLASH_NOW */
static void
	LOCALFUNCTION__SPLASH_DRAW(struct S_SPLASH_PICTURE *PICTURE, LONG NOW)
{
	const double	TIME = NOW - PICTURE->LEAVES;
	const double	NEW = PICTURE->ICON_SIDE * ORIGIN_CORE_WIDE / 2.0;
	double			LANDS;
	double			CORE_Y;
	double			PART;
	double			WIDE;
	int				TAIL;
	int				LINE;

	LANDS = 0.0;

	if (PICTURE->FLIGHT > 0.0)
		LANDS = SPLASH_LIFT + PICTURE->FLIGHT;

	TAIL = LOCALFUNCTION__SPLASH_FRAME(PICTURE, TIME);

	for (LINE = 0; LINE < PICTURE->HIGH; LINE++)
		memset(
			PICTURE->PIXELS + (size_t)LINE * PICTURE->ROW,
			0,
			PICTURE->WIDE * sizeof(DWORD)
		);

	if (G_SPLASH.STILL)
	{
		LOCALFUNCTION__SPLASH_ICON(PICTURE, -1.0);
		return ;
	}

	if (PICTURE->FLIGHT > 0.0)
		LOCALFUNCTION__SPLASH_FLY(PICTURE, TIME, TAIL);

	if (TIME < LANDS)
		return ;

	/* IT IS THERE: A WAVE, THE ICON AROUND IT, THEN THE ELECTRONS LEAVE IT */
	CORE_Y = PICTURE->MIDDLE_Y + PICTURE->ICON_SIDE * (ORIGIN_CORE_Y - 0.5);
	WIDE = LOCALFUNCTION__SPLASH_SOFT(
		LOCALFUNCTION__SPLASH_PART(TIME, LANDS + 110.0, 520.0)
	);

	if (WIDE > 0.0)
		LOCALFUNCTION__SPLASH_ORBITS(
			PICTURE, (double)(NOW - G_SPLASH.BEGAN), WIDE, 0
		);

	PART = LOCALFUNCTION__SPLASH_PART(TIME, LANDS, SPLASH_BUILD);

	if (PART < 1.0)
		LOCALFUNCTION__SPLASH_ICON(
			PICTURE,
			LOCALFUNCTION__SPLASH_SOFT(PART) * 0.92 * PICTURE->ICON_SIDE
		);
	else
		LOCALFUNCTION__SPLASH_ICON(PICTURE, -1.0);

	PART = LOCALFUNCTION__SPLASH_PART(TIME, LANDS, 420.0);

	if (PART < 1.0)
	{
		LOCALFUNCTION__SPLASH_WAVE(
			PICTURE,
			PICTURE->MIDDLE_X,
			CORE_Y,
			NEW + 104.0 * PICTURE->SCALE * LOCALFUNCTION__SPLASH_SOFT(PART),
			(2.0 + 7.0 * (1.0 - PART)) * PICTURE->SCALE,
			0.55 * (1.0 - PART) * (1.0 - PART)
		);

		LOCALFUNCTION__SPLASH_CORE(
			PICTURE,
			PICTURE->MIDDLE_X,
			CORE_Y,
			NEW * (
				1.0 + 0.9 * (1.0 - LOCALFUNCTION__SPLASH_SOFT(PART))
			),
			(1.0 - PART) * (1.0 - PART)
		);
	}

	if (WIDE > 0.0)
		LOCALFUNCTION__SPLASH_ORBITS(
			PICTURE, (double)(NOW - G_SPLASH.BEGAN), WIDE, 1
		);
}

/* THE EXE'S ICON AS PIXELS (free() THEM). NULL: IT COULD NOT BE READ */
static BYTE *
	LOCALFUNCTION__SPLASH_ICON_READ(HDC SCREEN)
{
	BITMAPINFO	INFO;
	ICONINFO	PARTS;
	HICON		ICON;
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

	PIXELS = NULL;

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

		if (LINES == 0)
		{
			free(PIXELS);
			PIXELS = NULL;
		}

		DeleteObject(PARTS.hbmColor);
		DeleteObject(PARTS.hbmMask);
	}

	DestroyIcon(ICON);
	return (PIXELS);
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
	SEEN = 1.0;

	for (;;)
	{
		while (PeekMessageW(&MESSAGE, NULL, 0, 0, PM_REMOVE))
			DispatchMessageW(&MESSAGE);

		LEFT = 90;

		if (G_SPLASH.END != 0)
			LEFT = 90 - (LOCALFUNCTION__SPLASH_NOW() - G_SPLASH.END);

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

		LOCALFUNCTION__SPLASH_DRAW(PICTURE, LOCALFUNCTION__SPLASH_NOW());
		GdiFlush();
		BLEND.SourceConstantAlpha = (BYTE)(255.0 * SEEN * LEFT / 90.0);
		PLACE.x = PICTURE->LEFT;
		PLACE.y = PICTURE->TOP;
		SIDE.cx = PICTURE->WIDE;
		SIDE.cy = PICTURE->HIGH;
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

/*
 * WHERE THE CORE COMES FROM AND HOW LONG IT FLIES. THE FIRST THING THAT
 * HAPPENS: START AND ITS ICON ARE GONE IN A MOMENT
 */
static void
	LOCALFUNCTION__SPLASH_PLAN(struct S_SPLASH_PICTURE *PICTURE, HDC SCREEN)
{
	double	FAR_X;
	double	FAR_Y;
	double	FAR_AWAY;

	PICTURE->FLIGHT = 0.0;
	PICTURE->ORIGIN.X = G_SPLASH.MOUSE.x;
	PICTURE->ORIGIN.Y = G_SPLASH.MOUSE.y;
	PICTURE->ORIGIN.SIZE = 0.0;

	if (G_SPLASH.CLICKED && !G_SPLASH.STILL && (PICTURE->SOURCE != NULL))
	{
		ORIGIN_FIND(
			SCREEN,
			PICTURE->SOURCE,
			SPLASH_SOURCE,
			PICTURE->SCALE,
			&PICTURE->ORIGIN
		);
		FAR_X = PICTURE->ORIGIN.X - G_SPLASH.X;
		FAR_Y = PICTURE->ORIGIN.Y - G_SPLASH.Y;
		FAR_AWAY = sqrt(FAR_X * FAR_X + FAR_Y * FAR_Y) / PICTURE->SCALE;

		/* A LONGER WAY TAKES A LITTLE LONGER. A FEW PIXELS ARE NO WAY */
		if (FAR_AWAY > 48.0)
			PICTURE->FLIGHT = min(340.0 + FAR_AWAY * 0.16, 580.0);
	}

	PICTURE->LEAVES = LOCALFUNCTION__SPLASH_NOW();
	G_SPLASH.WHOLE = PICTURE->LEAVES | 1;

	if (!G_SPLASH.STILL)
		G_SPLASH.WHOLE = (LONG)(PICTURE->LEAVES + SPLASH_WHOLE) | 1;

	if (PICTURE->FLIGHT > 0.0)
		G_SPLASH.WHOLE = (LONG)(
			PICTURE->LEAVES + SPLASH_LIFT + PICTURE->FLIGHT + SPLASH_WHOLE
		) | 1;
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
	{
		G_SPLASH.WHOLE = LOCALFUNCTION__SPLASH_NOW() | 1;
		return (0);
	}

	SCREEN = GetDC(NULL);
	MEMORY = CreateCompatibleDC(SCREEN);
	PICTURE.SCALE = webview_window_dpi(WINDOW) / 96.0;
	PICTURE.ROW = (int)(SPLASH_FIELD * PICTURE.SCALE);
	PICTURE.ICON_SIDE = (int)(SPLASH_ICON * PICTURE.SCALE);
	PICTURE.ICON = NULL;
	PICTURE.SOURCE = LOCALFUNCTION__SPLASH_ICON_READ(SCREEN);
	LOCALFUNCTION__SPLASH_PLAN(&PICTURE, SCREEN);

	if (PICTURE.SOURCE != NULL)
		PICTURE.ICON =
			LOCALFUNCTION__SPLASH_ICON_FIT(PICTURE.SOURCE, PICTURE.ICON_SIDE);

	memset(&INFO, 0, sizeof(INFO));
	INFO.bmiHeader.biSize = sizeof(INFO.bmiHeader);
	INFO.bmiHeader.biWidth = PICTURE.ROW;
	INFO.bmiHeader.biHeight = -PICTURE.ROW;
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

	/* NOBODY WAITS FOR WHAT DOES NOT COME (SPLASH_LEFT) */
	G_SPLASH.WHOLE = LOCALFUNCTION__SPLASH_NOW() | 1;
	free(PICTURE.ICON);
	free(PICTURE.SOURCE);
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
 * THE SCREEN. ASIDE: THE CLASS OF A WINDOW OF OURS IT MAKES ROOM FOR. CLICKED:
 * SOMEONE STARTED US, SO THE MOUSE IS WHERE THAT WAS
 */
static void
	SPLASH_START(const WCHAR *ASIDE, int CLICKED)
{
	RECT		PLACE;
	MONITORINFO	INFO;
	HMONITOR	MONITOR;
	int			MAXIMIZED;

	G_SPLASH.CLICKED = (CLICKED && GetCursorPos(&G_SPLASH.MOUSE));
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
	G_SPLASH.WHOLE = 0;
	G_SPLASH.BEGAN = LOCALFUNCTION__SPLASH_NOW();
	G_SPLASH.STILL = SETTINGS_PAGE_HAS(L"\"motion\":false");
	lstrcpynW(G_SPLASH.ASIDE, ASIDE, 64);
	G_SPLASH.THREAD =
		CreateThread(NULL, 0, &LOCALFUNCTION__SPLASH_THREAD, NULL, 0, NULL);
}

/* MS SINCE IT BEGAN: WHERE ITS ELECTRONS ARE */
static LONG
	SPLASH_TIME(void)
{
	return (LOCALFUNCTION__SPLASH_NOW() - G_SPLASH.BEGAN);
}

/* MS UNTIL THE ICON AND ITS ELECTRONS ARE ALL THERE: THE PAGE GOES ON THEN */
static LONG
	SPLASH_LEFT(void)
{
	if (G_SPLASH.THREAD == NULL)
		return (0);

	if (G_SPLASH.WHOLE == 0)
		return (20);

	return (max(G_SPLASH.WHOLE - LOCALFUNCTION__SPLASH_NOW(), 0));
}

/* IT FADES AFTER WAIT MS. WAIT 0: IT IS GONE WHEN THIS RETURNS */
static void
	SPLASH_END(DWORD WAIT)
{
	if (G_SPLASH.THREAD == NULL)
		return ;

	/* 0 MEANS "NOT YET": NEVER THAT */
	G_SPLASH.END = (LONG)(LOCALFUNCTION__SPLASH_NOW() + WAIT) | 1;

	if (WAIT == 0)
	{
		G_SPLASH.END = (LOCALFUNCTION__SPLASH_NOW() - 1000) | 1;
		WaitForSingleObject(G_SPLASH.THREAD, 500);
	}

	CloseHandle(G_SPLASH.THREAD);
	G_SPLASH.THREAD = NULL;
}
/* ****************************** [^] API [^] ******************************* */

#endif /* !SPLASH_H */
