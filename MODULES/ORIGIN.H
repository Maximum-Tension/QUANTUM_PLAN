/******************************************************************************\
# H - ORIGIN                                     #       Maximum Tension       #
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
 * WHERE THE PROGRAM WAS STARTED FROM: THE ICON THAT WAS CLICKED, WHEREVER IT IS
 * (DESKTOP, START, TASKBAR, EXPLORER).
 *
 * WINDOWS TELLS A PROGRAM NOTHING ABOUT THAT, BUT THE MOUSE IS STILL ON THE
 * ICON OR CLOSE TO IT. SO THE SCREEN AROUND THE MOUSE IS LOOKED AT ONCE, AND
 * OUR OWN ICON IS SEARCHED IN IT, IN EVERY SIZE:
 *
 * - ONLY THE INNER PART OF THE ICON COUNTS. ITS CORNERS SHOW WHAT IS BEHIND IT.
 * - A PLACE IS WORTH A LOOK ONLY WHEN SOMETHING ORANGE IS WHERE THE CORE WOULD
 *   BE. THAT LEAVES OUT ALMOST EVERYTHING, AND COSTS NEXT TO NOTHING.
 * - THEN BRIGHTNESS AND COLOUR OF A GRID OF CELLS ARE COMPARED WITH THE ICON'S
 *   (NORMALIZED CROSS-CORRELATION: A LIGHTER OR HALF FADED ICON FITS AS WELL).
 *   OURS REACHES 0.92 AND MORE, OTHER ICONS 0.6.
 *
 * THE PICTURE STAYS IN MEMORY FOR THESE FEW MILLISECONDS AND GOES NOWHERE.
 */

#ifndef ORIGIN_H
#define ORIGIN_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include <windows.h>
/******* "^^^^^^^^^"
 * typedef	BITMAPINFO;
 * BOOL		BitBlt(HDC, int, int, int, int, HDC, int, int, DWORD);
 * HBITMAP	CreateDIBSection(
 * 	HDC, const BITMAPINFO *, UINT, void **, HANDLE, DWORD
 * );
 */
#include <math.h>
/******* "^^^^^^"
 * double	sqrt(double);
 */
/* **************************** [^] INCLUDES [^] **************************** */

#define ORIGIN_REACH 220 /* PIXELS OF 96 DPI AROUND THE MOUSE */
#define ORIGIN_CELLS 14 /* THE GRID, EACH WAY */
#define ORIGIN_EDGE 0.14 /* OF THE ICON, LEFT OUT ON EVERY SIDE */
#define ORIGIN_CORE_X 0.5000 /* THE MIDDLE OF THE CORE IN THE ICON */
#define ORIGIN_CORE_Y 0.5110
#define ORIGIN_CORE_WIDE 0.115 /* THE CORE'S WIDTH, OF THE ICON'S */
#define ORIGIN_LIKE 0.80 /* FROM HERE ON IT IS OURS */
#define ORIGIN_FAR 0.00015 /* A NEARER ONE WINS: LESS FOR EVERY PIXEL */

struct	S_ORIGIN
{
	double	X; /* THE MIDDLE OF ITS CORE ON THE SCREEN */
	double	Y;
	double	SIZE; /* OF THE ICON, IN PIXELS. 0: NOT FOUND, X Y IS THE MOUSE */
};

struct	S_ORIGIN_LOOK
{
	/* SUMS OF ALL PIXELS ABOVE AND LEFT: A CELL'S MEAN IS FOUR LOOKS */
	LONG	*LIGHT;
	LONG	*WARM; /* RED LESS BLUE */
	int		WIDE;
	int		HIGH;
	double	MOUSE_X;
	double	MOUSE_Y;
	/* THE ICON'S OWN GRID, LESS ITS MEAN: LIGHT, THEN WARM */
	float	ICON[2 * ORIGIN_CELLS * ORIGIN_CELLS];
	double	ICON_LENGTH;
};

/* THE MEAN OF A CELL */
static double
	LOCALFUNCTION__ORIGIN_MEAN(
		const LONG *SUMS,
		int WIDE,
		int LEFT,
		int TOP,
		int RIGHT,
		int BOTTOM
	)
{
	const LONG	*ABOVE = SUMS + TOP * (WIDE + 1);
	const LONG	*BELOW = SUMS + BOTTOM * (WIDE + 1);

	return (
		(double)(BELOW[RIGHT] - ABOVE[RIGHT] - BELOW[LEFT] + ABOVE[LEFT]) /
		((RIGHT - LEFT) * (BOTTOM - TOP))
	);
}

/* 32-BIT PIXELS (BGRA) INTO THE TWO SUMS. 0: NO MEMORY */
static int
	LOCALFUNCTION__ORIGIN_SUMS(
		const BYTE *PIXELS,
		int WIDE,
		int HIGH,
		LONG **LIGHT,
		LONG **WARM
	)
{
	const size_t	MANY = (size_t)(WIDE + 1) * (HIGH + 1);
	const BYTE		*FROM;
	LONG			LIGHTS;
	LONG			WARMS;
	int				X;
	int				Y;
	int				AT;

	*LIGHT = (LONG *)calloc(MANY, sizeof(LONG));
	*WARM = (LONG *)calloc(MANY, sizeof(LONG));

	if ((*LIGHT == NULL) || (*WARM == NULL))
		return (0);

	FROM = PIXELS;

	for (Y = 0; Y < HIGH; Y++)
	{
		LIGHTS = 0;
		WARMS = 0;

		for (X = 0; X < WIDE; X++)
		{
			LIGHTS += (FROM[0] + 2 * FROM[1] + FROM[2]) >> 2;
			WARMS += (LONG)FROM[2] - FROM[0];
			AT = (Y + 1) * (WIDE + 1) + X + 1;
			(*LIGHT)[AT] = (*LIGHT)[AT - WIDE - 1] + LIGHTS;
			(*WARM)[AT] = (*WARM)[AT - WIDE - 1] + WARMS;
			FROM += 4;
		}
	}

	return (1);
}

/*
 * THE GRID OF A SQUARE, LESS ITS MEAN, AND ITS LENGTH AS A VECTOR. BELOW 0: IT
 * IS NOT ALL INSIDE
 */
static double
	LOCALFUNCTION__ORIGIN_GRID(
		const LONG *LIGHT,
		const LONG *WARM,
		int WIDE,
		int HIGH,
		double LEFT,
		double TOP,
		double SIZE,
		float *GRID
	)
{
	const int		MANY = ORIGIN_CELLS * ORIGIN_CELLS;
	const double	STEP = SIZE * (1.0 - 2.0 * ORIGIN_EDGE) / ORIGIN_CELLS;
	const double	EDGE = SIZE * ORIGIN_EDGE + 0.5;
	int				EDGE_X[ORIGIN_CELLS + 1];
	int				EDGE_Y[ORIGIN_CELLS + 1];
	double			MEAN[2];
	double			LENGTH;
	int				CELL;
	int				X;
	int				Y;

	for (CELL = 0; CELL <= ORIGIN_CELLS; CELL++)
	{
		EDGE_X[CELL] = (int)floor(LEFT + EDGE + CELL * STEP);
		EDGE_Y[CELL] = (int)floor(TOP + EDGE + CELL * STEP);
	}

	if (
		(EDGE_X[0] < 0) ||
		(EDGE_Y[0] < 0) ||
		(EDGE_X[ORIGIN_CELLS] + 1 > WIDE) ||
		(EDGE_Y[ORIGIN_CELLS] + 1 > HIGH)
	)
		return (-1.0);

	MEAN[0] = 0.0;
	MEAN[1] = 0.0;

	for (CELL = 0; CELL < MANY; CELL++)
	{
		X = CELL % ORIGIN_CELLS;
		Y = CELL / ORIGIN_CELLS;
		/* A CELL OF A VERY SMALL ICON IS STILL ONE PIXEL */
		GRID[CELL] = (float)LOCALFUNCTION__ORIGIN_MEAN(
			LIGHT,
			WIDE,
			EDGE_X[X],
			EDGE_Y[Y],
			EDGE_X[X + 1] + (EDGE_X[X + 1] == EDGE_X[X]),
			EDGE_Y[Y + 1] + (EDGE_Y[Y + 1] == EDGE_Y[Y])
		);
		GRID[MANY + CELL] = (float)LOCALFUNCTION__ORIGIN_MEAN(
			WARM,
			WIDE,
			EDGE_X[X],
			EDGE_Y[Y],
			EDGE_X[X + 1] + (EDGE_X[X + 1] == EDGE_X[X]),
			EDGE_Y[Y + 1] + (EDGE_Y[Y + 1] == EDGE_Y[Y])
		);
		MEAN[0] += GRID[CELL];
		MEAN[1] += GRID[MANY + CELL];
	}

	LENGTH = 0.0;

	for (CELL = 0; CELL < 2 * MANY; CELL++)
	{
		GRID[CELL] -= (float)(MEAN[CELL / MANY] / MANY);
		LENGTH += GRID[CELL] * GRID[CELL];
	}

	return (sqrt(LENGTH));
}

/* HOW MUCH A SQUARE OF THE SCREEN IS OUR ICON: 1 IS EXACTLY, LESS FAR AWAY */
static double
	LOCALFUNCTION__ORIGIN_LIKE(
		const struct S_ORIGIN_LOOK *LOOK,
		double LEFT,
		double TOP,
		double SIZE
	)
{
	const double	FAR_X = LEFT + SIZE / 2.0 - LOOK->MOUSE_X;
	const double	FAR_Y = TOP + SIZE / 2.0 - LOOK->MOUSE_Y;
	float			GRID[2 * ORIGIN_CELLS * ORIGIN_CELLS];
	double			LENGTH;
	double			SAME;
	int				CELL;

	LENGTH = LOCALFUNCTION__ORIGIN_GRID(
		LOOK->LIGHT, LOOK->WARM, LOOK->WIDE, LOOK->HIGH, LEFT, TOP, SIZE, GRID
	);

	/* OUTSIDE, OR NEXT TO NOTHING IN IT */
	if (LENGTH < 60.0)
		return (0.0);

	SAME = 0.0;

	for (CELL = 0; CELL < 2 * ORIGIN_CELLS * ORIGIN_CELLS; CELL++)
		SAME += GRID[CELL] * LOOK->ICON[CELL];

	return (
		SAME / (LENGTH * LOOK->ICON_LENGTH) -
		sqrt(FAR_X * FAR_X + FAR_Y * FAR_Y) * ORIGIN_FAR
	);
}

/* HOW WARM A SMALL SPOT OF THE ICON IS. X, Y: ITS MIDDLE, PARTS OF THE ICON */
static double
	LOCALFUNCTION__ORIGIN_WARM(
		const struct S_ORIGIN_LOOK *LOOK,
		double LEFT,
		double TOP,
		double SIZE,
		double X,
		double Y
	)
{
	const double	HALF = SIZE * ORIGIN_CORE_WIDE * 0.35;
	const int		SPOT_LEFT = (int)(LEFT + SIZE * X - HALF);
	const int		SPOT_TOP = (int)(TOP + SIZE * Y - HALF);

	return (
		LOCALFUNCTION__ORIGIN_MEAN(
			LOOK->WARM,
			LOOK->WIDE,
			SPOT_LEFT,
			SPOT_TOP,
			(int)(LEFT + SIZE * X + HALF) + 1,
			(int)(TOP + SIZE * Y + HALF) + 1
		)
	);
}

/*
 * 1 = IT MAY BE OUR ICON: THE CORE IS WARMER THAN THE THREE BOXES AROUND IT.
 * HOW WARM DOES NOT COUNT, START IS HALF GONE WHEN WE LOOK: WHAT IS BEHIND IT
 * SHINES THROUGH
 */
static int
	LOCALFUNCTION__ORIGIN_CORE(
		const struct S_ORIGIN_LOOK *LOOK,
		double LEFT,
		double TOP,
		double SIZE
	)
{
	double	LEAST;

	LEAST = LOCALFUNCTION__ORIGIN_WARM(
		LOOK, LEFT, TOP, SIZE, ORIGIN_CORE_X, ORIGIN_CORE_Y
	) - 32.0;

	return (
		(
			LOCALFUNCTION__ORIGIN_WARM(LOOK, LEFT, TOP, SIZE, 0.5, 0.353) <
			LEAST
		) &&
		(
			LOCALFUNCTION__ORIGIN_WARM(LOOK, LEFT, TOP, SIZE, 0.353, 0.594) <
			LEAST
		) &&
		(
			LOCALFUNCTION__ORIGIN_WARM(LOOK, LEFT, TOP, SIZE, 0.646, 0.594) <
			LEAST
		)
	);
}

/* THE BEST PLACE IN THE PICTURE. LIKE: HOW GOOD IT IS */
static void
	LOCALFUNCTION__ORIGIN_SEARCH(
		const struct S_ORIGIN_LOOK *LOOK,
		double *BEST_LEFT,
		double *BEST_TOP,
		double *BEST_SIZE,
		double *BEST_LIKE
	)
{
	double	LEFT;
	double	TOP;
	double	SIZE;
	double	STEP;
	double	LIKE;
	double	FROM_LEFT;
	double	FROM_TOP;
	double	FROM_SIZE;
	int		ROUND;
	int		TRY;

	*BEST_LIKE = 0.0;
	*BEST_LEFT = 0.0;
	*BEST_TOP = 0.0;
	*BEST_SIZE = 0.0;

	for (
		SIZE = 15.0;
		(SIZE < LOOK->WIDE) && (SIZE < LOOK->HIGH);
		SIZE *= 1.09
	)
	{
		STEP = SIZE / 16.0;

		if (STEP < 1.0)
			STEP = 1.0;

		for (TOP = 0.0; TOP + SIZE < LOOK->HIGH; TOP += STEP)
		{
			for (LEFT = 0.0; LEFT + SIZE < LOOK->WIDE; LEFT += STEP)
			{
				if (!LOCALFUNCTION__ORIGIN_CORE(LOOK, LEFT, TOP, SIZE))
					continue ;

				LIKE = LOCALFUNCTION__ORIGIN_LIKE(LOOK, LEFT, TOP, SIZE);

				if (LIKE > *BEST_LIKE)
				{
					*BEST_LIKE = LIKE;
					*BEST_LEFT = LEFT;
					*BEST_TOP = TOP;
					*BEST_SIZE = SIZE;
				}
			}
		}
	}

	/* THEN AROUND IT, IN SMALLER AND SMALLER STEPS: 5 X 5 PLACES, 5 SIZES */
	for (ROUND = 0; (ROUND < 4) && (*BEST_SIZE > 0.0); ROUND++)
	{
		FROM_LEFT = *BEST_LEFT;
		FROM_TOP = *BEST_TOP;
		FROM_SIZE = *BEST_SIZE;
		STEP = FROM_SIZE / 24.0 / (1 << ROUND);

		for (TRY = 0; TRY < 125; TRY++)
		{
			SIZE = FROM_SIZE * (1.0 + (TRY / 25 - 2) * 0.025 / (1 << ROUND));
			LEFT = FROM_LEFT + (FROM_SIZE - SIZE) / 2.0 + (TRY % 5 - 2) * STEP;
			TOP = FROM_TOP + (FROM_SIZE - SIZE) / 2.0 +
				(TRY / 5 % 5 - 2) * STEP;
			LIKE = LOCALFUNCTION__ORIGIN_LIKE(LOOK, LEFT, TOP, SIZE);

			if (LIKE > *BEST_LIKE)
			{
				*BEST_LIKE = LIKE;
				*BEST_LEFT = LEFT;
				*BEST_TOP = TOP;
				*BEST_SIZE = SIZE;
			}
		}
	}
}

/* THE SAME FOR A PICTURE THAT IS ALREADY THERE: LEFT, TOP IS ITS PLACE */
static void
	ORIGIN_IN(
		const BYTE *PIXELS,
		int WIDE,
		int HIGH,
		int LEFT,
		int TOP,
		const BYTE *ICON,
		int ICON_SIDE,
		struct S_ORIGIN *ORIGIN
	)
{
	struct S_ORIGIN_LOOK	LOOK;
	LONG					*LIGHT;
	LONG					*WARM;
	double					AT_LEFT;
	double					AT_TOP;
	double					SIZE;
	double					LIKE;
	int						READY;

	memset(&LOOK, 0, sizeof(LOOK));
	LOOK.WIDE = WIDE;
	LOOK.HIGH = HIGH;
	LOOK.MOUSE_X = ORIGIN->X - LEFT;
	LOOK.MOUSE_Y = ORIGIN->Y - TOP;
	ORIGIN->SIZE = 0.0;
	READY = LOCALFUNCTION__ORIGIN_SUMS(
		ICON, ICON_SIDE, ICON_SIDE, &LIGHT, &WARM
	);

	if (READY)
		LOOK.ICON_LENGTH = LOCALFUNCTION__ORIGIN_GRID(
			LIGHT, WARM, ICON_SIDE, ICON_SIDE, 0.0, 0.0, ICON_SIDE, LOOK.ICON
		);

	free(LIGHT);
	free(WARM);

	if (
		READY &&
		(LOOK.ICON_LENGTH > 0.0) &&
		LOCALFUNCTION__ORIGIN_SUMS(PIXELS, WIDE, HIGH, &LOOK.LIGHT, &LOOK.WARM)
	)
	{
		LOCALFUNCTION__ORIGIN_SEARCH(&LOOK, &AT_LEFT, &AT_TOP, &SIZE, &LIKE);

		if (LIKE >= ORIGIN_LIKE)
		{
			ORIGIN->X = LEFT + AT_LEFT + SIZE * ORIGIN_CORE_X;
			ORIGIN->Y = TOP + AT_TOP + SIZE * ORIGIN_CORE_Y;
			ORIGIN->SIZE = SIZE;
		}
	}

	free(LOOK.LIGHT);
	free(LOOK.WARM);
}

/*
 * THE ICON NEAR ORIGIN->X, Y (WHERE THE MOUSE WAS WHEN WE STARTED). ICON: OURS,
 * ICON_SIDE PIXELS EACH WAY, BGRA. SCALE: DPI / 96.
 */
static void
	ORIGIN_FIND(
		HDC SCREEN,
		const BYTE *ICON,
		int ICON_SIDE,
		double SCALE,
		struct S_ORIGIN *ORIGIN
	)
{
	const int	REACH = (int)(ORIGIN_REACH * SCALE);
	const int	LEFT = (int)ORIGIN->X - REACH;
	const int	TOP = (int)ORIGIN->Y - REACH;
	BITMAPINFO	INFO;
	HBITMAP		BITMAP;
	HGDIOBJ		OLD;
	HDC			MEMORY;
	void		*PIXELS;

	ORIGIN->SIZE = 0.0;
	memset(&INFO, 0, sizeof(INFO));
	INFO.bmiHeader.biSize = sizeof(INFO.bmiHeader);
	INFO.bmiHeader.biWidth = REACH * 2;
	INFO.bmiHeader.biHeight = -REACH * 2;
	INFO.bmiHeader.biPlanes = 1;
	INFO.bmiHeader.biBitCount = 32;
	INFO.bmiHeader.biCompression = BI_RGB;
	PIXELS = NULL;
	MEMORY = CreateCompatibleDC(SCREEN);
	BITMAP = CreateDIBSection(MEMORY, &INFO, DIB_RGB_COLORS, &PIXELS, NULL, 0);

	if ((BITMAP != NULL) && (PIXELS != NULL))
	{
		OLD = SelectObject(MEMORY, BITMAP);

		if (
			BitBlt(
				MEMORY, 0, 0, REACH * 2, REACH * 2, SCREEN, LEFT, TOP, SRCCOPY
			)
		)
		{
			GdiFlush();
			ORIGIN_IN(
				(const BYTE *)PIXELS,
				REACH * 2,
				REACH * 2,
				LEFT,
				TOP,
				ICON,
				ICON_SIDE,
				ORIGIN
			);
		}

		SelectObject(MEMORY, OLD);
	}

	if (BITMAP != NULL)
		DeleteObject(BITMAP);

	DeleteDC(MEMORY);
}

#endif /* !ORIGIN_H */
