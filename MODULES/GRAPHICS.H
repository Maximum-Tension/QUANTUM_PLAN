/******************************************************************************\
# H - GRAPHICS                                   #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/12/28 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/28 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/

/*
 * WHICH GRAPHICS CARD DRAWS THE PAGE. MOST LAPTOPS HAVE TWO: ONE IN THE
 * PROCESSOR THAT SAVES POWER, AND A FAST ONE. WINDOWS GIVES A BROWSER, AND SO
 * WEBVIEW2, THE FIRST.
 *
 * - THE BROWSER IS TOLD WHICH ONE WHEN IT STARTS, AND ONLY THEN: A CHANGE NEEDS
 *   A RESTART OF THE APP.
 * - ONE DATA FOLDER HAS ONE BROWSER, STARTED ONE WAY. A SECOND WINDOW THAT
 *   WANTS THE OTHER CARD (OR THE NEXT START, WHILE THE LAST BROWSER IS STILL
 *   CLOSING) WOULD GET AN ERROR INSTEAD OF A PAGE. SO EACH CHOICE HAS ITS OWN
 *   FOLDER. NOTHING OF OURS IS KEPT IN THERE.
 *
 * THE BLUR BEHIND THE WINDOW IS WINDOWS' OWN WORK, ON THE CARD THE SCREEN IS
 * PLUGGED INTO. NO PROGRAM CAN MOVE THAT.
 */

#ifndef GRAPHICS_H
#define GRAPHICS_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include <windows.h>
/******* "^^^^^^^^^"
 * HMODULE	LoadLibraryExW(LPCWSTR, HANDLE, DWORD);
 * FARPROC	GetProcAddress(HMODULE, LPCSTR);
 * BOOL		SetEnvironmentVariableW(LPCWSTR, LPCWSTR);
 */
#include <dxgi.h>
/******* "^^^^^^"
 * typedef	IDXGIAdapter1;
 * typedef	DXGI_ADAPTER_DESC1;
 */
#include "../WEBVIEW/WEBVIEW.H"
/******* "^^^^^^^^^^^^^^^^^^^^"
 * WEBVIEW_API int	webview_set_browser_arguments(const char *);
 * WEBVIEW_API char	*webview_data_dir(char *, size_t, const char *);
 */
#include "SETTINGS.H"
/******* "^^^^^^^^^^"
 * #define LOCALMACRO__KEY
 * static int	LOCALFUNCTION__SETTINGS_SAVE(
 * 	const WCHAR *, DWORD, const void *, DWORD
 * );
 */
/* **************************** [^] INCLUDES [^] **************************** */

#ifndef LOAD_LIBRARY_SEARCH_SYSTEM32
#define LOAD_LIBRARY_SEARCH_SYSTEM32 0X00000800
#endif /* !LOAD_LIBRARY_SEARCH_SYSTEM32 */

#define GRAPHICS_AUTOMATIC 0 /* WINDOWS DECIDES */
#define GRAPHICS_SAVING 1 /* THE ONE THAT SAVES POWER */
#define GRAPHICS_FAST 2
#define GRAPHICS_NAME 128 /* AS LONG AS DXGI'S OWN */
#define LOCALMACRO__GRAPHICS_FOLDER L"WEBVIEW2_USER_DATA_FOLDER"

/*
 * IDXGIFactory6 (WINDOWS 10 1803), WRITTEN OUT HERE: AN OLDER MINGW'S HEADERS
 * STOP BEFORE IT. OF ITS CALLS ONLY THE ONES WE USE HAVE A NAME, THE REST KEEP
 * THEIR PLACE: 26 OF THEM, FROM IDXGIObject TO IDXGIFactory5.
 */
#define GRAPHICS_WISH_SAVING 1 /* DXGI_GPU_PREFERENCE_MINIMUM_POWER */
#define GRAPHICS_WISH_FAST 2 /* DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE */
#define GRAPHICS_SOFTWARE 2 /* DXGI_ADAPTER_FLAG_SOFTWARE */

typedef struct S_GRAPHICS_FACTORY	S_GRAPHICS_FACTORY;

typedef struct S_GRAPHICS_CALLS
{
	HRESULT	(STDMETHODCALLTYPE *QueryInterface)(
		S_GRAPHICS_FACTORY *, REFIID, void **
	);
	ULONG	(STDMETHODCALLTYPE *AddRef)(S_GRAPHICS_FACTORY *);
	ULONG	(STDMETHODCALLTYPE *Release)(S_GRAPHICS_FACTORY *);
	void	*OTHERS[26];
	HRESULT	(STDMETHODCALLTYPE *EnumAdapterByGpuPreference)(
		S_GRAPHICS_FACTORY *, UINT, int, REFIID, void **
	);
}	S_GRAPHICS_CALLS;

struct	S_GRAPHICS_FACTORY
{
	const S_GRAPHICS_CALLS	*lpVtbl;
};

typedef HRESULT (WINAPI *T_GRAPHICS_FACTORY)(REFIID, void **);

/* GRAPHICS_...: WHAT THIS WINDOW STARTED WITH, AND WHAT THE NEXT ONE WILL */
static int	G_GRAPHICS;
static int	G_GRAPHICS_NEXT;

static const GUID	G_IID_FACTORY_6 = {
	0XC1B6694F, 0XFF09, 0X44A9,
	{0XB0, 0X3C, 0X77, 0X90, 0X0A, 0X0A, 0X1D, 0X17}
};

static const GUID	G_IID_ADAPTER_1 = {
	0X29038F61, 0X3839, 0X4626,
	{0X91, 0XFD, 0X08, 0X68, 0X79, 0X01, 0X1A, 0X05}
};

/* THE NAME OF THE CARD WINDOWS PUTS FIRST FOR THAT WISH, "": THERE IS NONE */
static void
	LOCALFUNCTION__GRAPHICS_NAME(
		S_GRAPHICS_FACTORY *FACTORY,
		int WISH,
		WCHAR *NAME
	)
{
	IDXGIAdapter1		*CARD;
	DXGI_ADAPTER_DESC1	ABOUT;

	NAME[0] = L'\0';
	CARD = NULL;

	if (
		FAILED(
			FACTORY->lpVtbl->EnumAdapterByGpuPreference(
				FACTORY, 0, WISH, &G_IID_ADAPTER_1, (void **)&CARD
			)
		) ||
		(CARD == NULL)
	)
		return ;

	if (
		SUCCEEDED(CARD->lpVtbl->GetDesc1(CARD, &ABOUT)) &&
		!(ABOUT.Flags & GRAPHICS_SOFTWARE)
	)
		lstrcpynW(NAME, ABOUT.Description, GRAPHICS_NAME);

	CARD->lpVtbl->Release(CARD);
}

/*
 * THE TWO CARDS' NAMES (GRAPHICS_NAME CHARACTERS EACH). THE SAME NAME TWICE:
 * THERE IS ONLY ONE. BOTH "": WINDOWS IS OLDER THAN 10 1803.
 */
static void
	GRAPHICS_NAMES(WCHAR *SAVING, WCHAR *FAST)
{
	T_GRAPHICS_FACTORY	MAKE;
	S_GRAPHICS_FACTORY	*FACTORY;
	HMODULE				LIBRARY;

	SAVING[0] = L'\0';
	FAST[0] = L'\0';
	LIBRARY = LoadLibraryExW(L"dxgi.dll", NULL, LOAD_LIBRARY_SEARCH_SYSTEM32);

	if (LIBRARY == NULL)
		return ;

	MAKE = (T_GRAPHICS_FACTORY)(void *)GetProcAddress(
		LIBRARY,
		"CreateDXGIFactory1"
	);
	FACTORY = NULL;

	if (
		(MAKE != NULL) &&
		SUCCEEDED(MAKE(&G_IID_FACTORY_6, (void **)&FACTORY)) &&
		(FACTORY != NULL)
	)
	{
		LOCALFUNCTION__GRAPHICS_NAME(FACTORY, GRAPHICS_WISH_SAVING, SAVING);
		LOCALFUNCTION__GRAPHICS_NAME(FACTORY, GRAPHICS_WISH_FAST, FAST);
		FACTORY->lpVtbl->Release(FACTORY);
	}

	FreeLibrary(LIBRARY);
}

/* THE CHOICE IS KEPT WITH THE OTHER SETTINGS, AS "Gpu". NOT THERE: AUTOMATIC */
static void
	LOCALFUNCTION__GRAPHICS_LOAD(void)
{
	HKEY	KEY;
	DWORD	VALUE;
	DWORD	TYPE;
	DWORD	SIZE;

	G_GRAPHICS_NEXT = GRAPHICS_AUTOMATIC;

	if (
		RegOpenKeyExW(
			HKEY_CURRENT_USER, LOCALMACRO__KEY, 0, KEY_READ, &KEY
		) != ERROR_SUCCESS
	)
		return ;

	SIZE = sizeof(VALUE);

	if (
		(
			RegQueryValueExW(
				KEY, L"Gpu", NULL, &TYPE, (BYTE *)&VALUE, &SIZE
			) == ERROR_SUCCESS
		) &&
		(TYPE == REG_DWORD) &&
		(VALUE <= GRAPHICS_FAST)
	)
		G_GRAPHICS_NEXT = (int)VALUE;

	RegCloseKey(KEY);
}

/* "0", "1" OR "2": THE CARD OF THE NEXT START */
static void
	GRAPHICS_SET(const char *VALUE)
{
	DWORD	NUMBER;

	NUMBER = GRAPHICS_AUTOMATIC;

	if ((VALUE[0] == '1') || (VALUE[0] == '2'))
		NUMBER = (DWORD)(VALUE[0] - '0');

	G_GRAPHICS_NEXT = (int)NUMBER;
	LOCALFUNCTION__SETTINGS_SAVE(L"Gpu", REG_DWORD, &NUMBER, sizeof(NUMBER));
}

/* BEFORE webview_init(): THE CARD THE BROWSER STARTS WITH */
static void
	GRAPHICS_BEFORE(void)
{
	const char	*ARGUMENT;
	const char	*NAME;
	char		FOLDER[1024];
	WCHAR		WIDE[1024];

	LOCALFUNCTION__GRAPHICS_LOAD();

	if (G_GRAPHICS_NEXT == GRAPHICS_SAVING)
	{
		ARGUMENT = "--force_low_power_gpu";
		NAME = "GRAPHICS_SAVING";
	}
	else if (G_GRAPHICS_NEXT == GRAPHICS_FAST)
	{
		ARGUMENT = "--force_high_performance_gpu";
		NAME = "GRAPHICS_FAST";
	}
	else
		return ;

	/* NO FOLDER OF ITS OWN: AS WINDOWS LIKES, RATHER THAN NO WINDOW AT ALL */
	if (
		(webview_data_dir(FOLDER, sizeof(FOLDER), NAME) == NULL) ||
		(MultiByteToWideChar(CP_UTF8, 0, FOLDER, -1, WIDE, 1024) == 0) ||
		!SetEnvironmentVariableW(LOCALMACRO__GRAPHICS_FOLDER, WIDE)
	)
		return ;

	webview_set_browser_arguments(ARGUMENT);
	G_GRAPHICS = G_GRAPHICS_NEXT;
}

/*
 * AFTER webview_init(): THE BROWSER RUNS. WHAT IT WAS TOLD GOES AGAIN, OR EVERY
 * PROGRAM STARTED FROM HERE WOULD BE TOLD THE SAME.
 */
static void
	GRAPHICS_AFTER(void)
{
	if (G_GRAPHICS == GRAPHICS_AUTOMATIC)
		return ;

	webview_set_browser_arguments(NULL);
	SetEnvironmentVariableW(LOCALMACRO__GRAPHICS_FOLDER, NULL);
}

#endif /* !GRAPHICS_H */
