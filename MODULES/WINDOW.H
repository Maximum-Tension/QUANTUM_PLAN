/******************************************************************************\
# H - WINDOW                                     #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/26 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/27 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/

/*
 * HOW BIG THE WINDOW IS: MAXIMIZED, AND THE WHOLE SCREEN (F11).
 *
 * IT HAS NO TITLE BAR OF WINDOWS' OWN, SO WINDOWS MAXIMIZES IT OVER THE WHOLE
 * SCREEN, THE TASKBAR TOO:
 *
 * - WINDOW_BUTTONS GIVES IT BACK WHAT THE TITLE BAR TOOK WITH IT: A CLICK ON
 *   THE TASKBAR MINIMIZES IT, WIN+UP AND THE TOP EDGE MAXIMIZE IT.
 * - WINDOW_MINMAX (WM_GETMINMAXINFO) SAYS WHERE "MAXIMIZED" STOPS.
 * - WINDOW_HOLD (WM_WINDOWPOSCHANGING) KEEPS IT THERE: WINDOWS COUNTS THE
 *   ANSWER ABOVE IN PIXELS OF THE MAIN SCREEN, AND A SECOND ONE MAY DIFFER.
 * - WINDOW_FIT PUTS IT RIGHT WHEN THE TASKBAR MOVES OR THE SCREEN CHANGES.
 * - WINDOW_FULL IS THE WHOLE SCREEN ON PURPOSE.
 *
 * AND IF IT IS SEEN AT ALL. A CLOAKED WINDOW IS THERE FOR ITSELF, WINDOWS JUST
 * DOES NOT DRAW IT: THE PAGE STARTS IN IT, AND NOBODY SEES IT BEFORE IT IS
 * READY, OR WHILE IT IS TAKEN APART.
 */

#ifndef WINDOW_H
#define WINDOW_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include <windows.h>
/******* "^^^^^^^^^"
 * typedef	MONITORINFO;
 * typedef	WINDOWPLACEMENT;
 * typedef	WINDOWPOS;
 * typedef	CWPSTRUCT;
 * HHOOK	SetWindowsHookExW(int, HOOKPROC, HINSTANCE, DWORD);
 * HMONITOR	MonitorFromWindow(HWND, DWORD);
 * HMONITOR	MonitorFromRect(LPCRECT, DWORD);
 * BOOL		GetMonitorInfoW(HMONITOR, LPMONITORINFO);
 * BOOL		GetWindowPlacement(HWND, WINDOWPLACEMENT *);
 * BOOL		SetWindowPlacement(HWND, const WINDOWPLACEMENT *);
 */
#include <shellapi.h>
/******* "^^^^^^^^^^"
 * typedef	APPBARDATA;
 * UINT_PTR	SHAppBarMessage(DWORD, PAPPBARDATA);
 */
/* **************************** [^] INCLUDES [^] **************************** */

#ifndef ABM_GETAUTOHIDEBAREX
#define ABM_GETAUTOHIDEBAREX 0XB /* WINDOWS 8 AND NEWER */
#endif /* !ABM_GETAUTOHIDEBAREX */

struct	S_WINDOW_FULL
{
	int				ON;
	WINDOWPLACEMENT	BEFORE; /* WHERE IT WAS, AND IF IT WAS MAXIMIZED */
};

static struct S_WINDOW_FULL	G_WINDOW_FULL;

/*
 * 1 = NO TITLE BAR OF WINDOWS' OWN. WITH ONE (THE GLASS WINDOW KEEPS IT,
 * HIDDEN) WINDOWS ALREADY STOPS AT THE TASKBAR.
 */
static int
	LOCALFUNCTION__WINDOW_BARE(HWND WINDOW)
{
	return (
		((DWORD)GetWindowLongW(WINDOW, GWL_STYLE) & WS_CAPTION) != WS_CAPTION
	);
}

/*
 * WHERE A MAXIMIZED WINDOW GOES ON THE SCREEN IT IS ON: ALL BUT THE TASKBAR. A
 * TASKBAR THAT HIDES ITSELF TAKES NO ROOM, BUT IT ONLY COMES BACK WHEN THE
 * MOUSE TOUCHES THE EDGE: 2 PIXELS THERE STAY FREE. 0: UNKNOWN
 */
static int
	LOCALFUNCTION__WINDOW_ROOM(HMONITOR MONITOR, RECT *WORK, RECT *SCREEN)
{
	MONITORINFO	INFO;
	APPBARDATA	BAR;
	UINT		EDGE;

	INFO.cbSize = sizeof(INFO);

	if (!GetMonitorInfoW(MONITOR, &INFO))
		return (0);

	*WORK = INFO.rcWork;
	*SCREEN = INFO.rcMonitor;

	for (EDGE = ABE_LEFT; EDGE <= ABE_BOTTOM; EDGE++)
	{
		memset(&BAR, 0, sizeof(BAR));
		BAR.cbSize = sizeof(BAR);
		BAR.uEdge = EDGE;
		BAR.rc = INFO.rcMonitor;

		if (SHAppBarMessage(ABM_GETAUTOHIDEBAREX, &BAR) == 0)
			continue ;

		if ((EDGE == ABE_LEFT) && (WORK->left == SCREEN->left))
			WORK->left += 2;
		else if ((EDGE == ABE_TOP) && (WORK->top == SCREEN->top))
			WORK->top += 2;
		else if ((EDGE == ABE_RIGHT) && (WORK->right == SCREEN->right))
			WORK->right -= 2;
		else if ((EDGE == ABE_BOTTOM) && (WORK->bottom == SCREEN->bottom))
			WORK->bottom -= 2;
	}

	return (1);
}

/* THE SCREEN IT IS ON */
static HMONITOR
	LOCALFUNCTION__WINDOW_SCREEN(HWND WINDOW)
{
	return (MonitorFromWindow(WINDOW, MONITOR_DEFAULTTONEAREST));
}

/*
 * THE LIBRARY TAKES THESE STYLES AWAY WITH THE TITLE BAR. WITHOUT THEM THE
 * TASKBAR ONLY EVER BRINGS THE WINDOW FORWARD, IT NEVER PUTS IT AWAY.
 *
 * NEVER WS_SYSMENU WITH THEM: ITS MENU GREYS "SIZE" OUT ON A WINDOW WITHOUT A
 * BORDER, AND WINDOWS THEN REFUSES TO RESIZE IT (win:size IN MAIN.C).
 */
static void
	WINDOW_BUTTONS(HWND WINDOW)
{
	if (!LOCALFUNCTION__WINDOW_BARE(WINDOW))
		return ;

	SetWindowLongPtrW(
		WINDOW,
		GWL_STYLE,
		GetWindowLongPtrW(WINDOW, GWL_STYLE) |
			WS_MINIMIZEBOX | WS_MAXIMIZEBOX
	);
	SetWindowPos(
		WINDOW,
		NULL,
		0,
		0,
		0,
		0,
		SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER |
			SWP_NOACTIVATE
	);
}

/* WM_GETMINMAXINFO: HOW FAR "MAXIMIZED" GOES */
static void
	WINDOW_MINMAX(HWND WINDOW, MINMAXINFO *INFO)
{
	RECT	WORK;
	RECT	SCREEN;

	if (
		!LOCALFUNCTION__WINDOW_BARE(WINDOW) ||
		!LOCALFUNCTION__WINDOW_ROOM(
			LOCALFUNCTION__WINDOW_SCREEN(WINDOW), &WORK, &SCREEN
		)
	)
		return ;

	/* COUNTED FROM THE CORNER OF ITS OWN SCREEN */
	INFO->ptMaxPosition.x = WORK.left - SCREEN.left;
	INFO->ptMaxPosition.y = WORK.top - SCREEN.top;
	INFO->ptMaxSize.x = WORK.right - WORK.left;
	INFO->ptMaxSize.y = WORK.bottom - WORK.top;
}

/* WM_WINDOWPOSCHANGING: A MAXIMIZED WINDOW FILLS ITS SCREEN'S FREE ROOM */
static void
	WINDOW_HOLD(HWND WINDOW, WINDOWPOS *PLACE)
{
	RECT	WORK;
	RECT	SCREEN;
	RECT	WANTED;

	if (
		(PLACE->flags & (SWP_NOMOVE | SWP_NOSIZE)) ||
		!IsZoomed(WINDOW) ||
		IsIconic(WINDOW) ||
		G_WINDOW_FULL.ON ||
		!LOCALFUNCTION__WINDOW_BARE(WINDOW)
	)
		return ;

	/* WHERE IT GOES, NOT WHERE IT IS: WIN+SHIFT+ARROW CHANGES THE SCREEN */
	WANTED.left = PLACE->x;
	WANTED.top = PLACE->y;
	WANTED.right = PLACE->x + PLACE->cx;
	WANTED.bottom = PLACE->y + PLACE->cy;

	if (
		!LOCALFUNCTION__WINDOW_ROOM(
			MonitorFromRect(&WANTED, MONITOR_DEFAULTTONEAREST), &WORK, &SCREEN
		)
	)
		return ;

	PLACE->x = WORK.left;
	PLACE->y = WORK.top;
	PLACE->cx = WORK.right - WORK.left;
	PLACE->cy = WORK.bottom - WORK.top;
}

/* A MAXIMIZED WINDOW THAT IS NOT WHERE IT SHOULD BE GOES THERE */
static void
	WINDOW_FIT(HWND WINDOW)
{
	RECT	WORK;
	RECT	SCREEN;
	RECT	NOW;

	if (
		!IsZoomed(WINDOW) ||
		G_WINDOW_FULL.ON ||
		!LOCALFUNCTION__WINDOW_BARE(WINDOW) ||
		!LOCALFUNCTION__WINDOW_ROOM(
			LOCALFUNCTION__WINDOW_SCREEN(WINDOW), &WORK, &SCREEN
		) ||
		!GetWindowRect(WINDOW, &NOW) ||
		EqualRect(&NOW, &WORK)
	)
		return ;

	SetWindowPos(
		WINDOW,
		NULL,
		WORK.left,
		WORK.top,
		WORK.right - WORK.left,
		WORK.bottom - WORK.top,
		SWP_NOZORDER | SWP_NOACTIVATE
	);
}

/*
 * F11: THE WHOLE SCREEN, OR BACK TO WHERE IT WAS. THERE IT DOES NOT COUNT AS
 * MAXIMIZED: SetWindowPlacement MAXIMIZES IT ANEW ON THE WAY BACK, AND ASKS US
 * AGAIN HOW FAR.
 */
static void
	WINDOW_FULL(HWND WINDOW)
{
	RECT	WORK;
	RECT	SCREEN;

	if (G_WINDOW_FULL.ON)
	{
		G_WINDOW_FULL.ON = 0;
		SetWindowPlacement(WINDOW, &G_WINDOW_FULL.BEFORE);
		return ;
	}

	G_WINDOW_FULL.BEFORE.length = sizeof(WINDOWPLACEMENT);

	if (
		!GetWindowPlacement(WINDOW, &G_WINDOW_FULL.BEFORE) ||
		!LOCALFUNCTION__WINDOW_ROOM(
			LOCALFUNCTION__WINDOW_SCREEN(WINDOW), &WORK, &SCREEN
		)
	)
		return ;

	G_WINDOW_FULL.ON = 1;
	SetWindowLongPtrW(
		WINDOW,
		GWL_STYLE,
		GetWindowLongPtrW(WINDOW, GWL_STYLE) & ~(LONG_PTR)WS_MAXIMIZE
	);
	SetWindowPos(
		WINDOW,
		HWND_TOP,
		SCREEN.left,
		SCREEN.top,
		SCREEN.right - SCREEN.left,
		SCREEN.bottom - SCREEN.top,
		SWP_NOACTIVATE
	);
}

/* ON 1: WINDOWS DOES NOT DRAW IT. 1 = DONE (WINDOWS 8 AND NEWER) */
static int
	WINDOW_CLOAK(HWND WINDOW, int ON)
{
	typedef HRESULT	(WINAPI *T_SET)(HWND, DWORD, LPCVOID, DWORD);
	static T_SET	SET;
	HMODULE			DWM;
	BOOL			VALUE;

	if (SET == NULL)
	{
		DWM = LoadLibraryW(L"dwmapi.dll");

		if (DWM != NULL)
			SET = (T_SET)(void *)GetProcAddress(DWM, "DwmSetWindowAttribute");
	}

	VALUE = (ON != 0);
	return (
		(SET != NULL) &&
		SUCCEEDED(SET(WINDOW, 13 /* DWMWA_CLOAK */, &VALUE, sizeof(VALUE)))
	);
}

/* THE FIRST WINDOW THIS THREAD SHOWS IS CLOAKED JUST BEFORE IT IS THERE */
static LRESULT CALLBACK
	LOCALFUNCTION__WINDOW_FIRST(int CODE, WPARAM WP, LPARAM LP)
{
	const CWPSTRUCT	*SENT;

	SENT = (const CWPSTRUCT *)LP;

	if (
		(CODE == HC_ACTION) &&
		(SENT->message == WM_SHOWWINDOW) &&
		(SENT->wParam != 0) &&
		!(GetWindowLongW(SENT->hwnd, GWL_STYLE) & WS_CHILD)
	)
		WINDOW_CLOAK(SENT->hwnd, 1);

	return (CallNextHookEx(NULL, CODE, WP, LP));
}

/*
 * THE LIBRARY SHOWS ITS WINDOW INSIDE webview_init, BLACK, LONG BEFORE THE PAGE
 * IS THERE. BEFORE IT: WINDOW_UNSEEN(NULL), AFTER IT: WINDOW_UNSEEN(THE HOOK).
 */
static HHOOK
	WINDOW_UNSEEN(HHOOK HOOK)
{
	if (HOOK != NULL)
	{
		UnhookWindowsHookEx(HOOK);
		return (NULL);
	}

	return (
		SetWindowsHookExW(
			WH_CALLWNDPROC,
			&LOCALFUNCTION__WINDOW_FIRST,
			NULL,
			GetCurrentThreadId()
		)
	);
}

#endif /* !WINDOW_H */
