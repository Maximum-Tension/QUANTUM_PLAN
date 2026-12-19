/******************************************************************************\
# H - CLIPBOARD                                  #       Maximum Tension       #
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
|*|                                CLIPBOARD                                 |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| COPIES A SECRET (A PASSWORD, AN INWAY CODE) THE CAREFUL WAY: WITH THE    |*|
|*| MARKS WINDOWS AND CLIPBOARD TOOLS READ AS "DO NOT KEEP THIS" (NOT IN     |*|
|*| WIN+V HISTORY, NOT TO THE CLOUD, NOT TO CLIPBOARD WATCHERS THAT HONOUR   |*|
|*| IT, SUCH AS INWAY'S COPY AND PASTE). 30 SECONDS LATER IT IS CLEARED,     |*|
|*| UNLESS SOMETHING ELSE WAS COPIED SINCE.                                  |*|
|*|__________________________________________________________________________|*|
|*'..........................................................................'*|
|* :                                                                        : *|
|* :  v [PAGE (JAVASCRIPT)]                                                 : *|
|* : 1|                                                                     : *|
|* : 2| await qp.call("secret.copy", {text: "p4ssw0rd"});                   : *|
|* : 3|                                                                     : *|
|* :                                                                        : *|
|* '........................................................................' *|
\******************************************************************************/

#ifndef CLIPBOARD_H
#define CLIPBOARD_H 202612 /* VERSION */

/* **************************** [v] INCLUDES [v] **************************** */
#include "ANSWER.H"
/******* "^^^^^^^^"
 * static char	*ANSWER_FAIL(const char *, const char *);
 * static char	*ANSWER_OK_RAW(const char *);
 */
#include "CRYPTO.H"
/******* "^^^^^^^^^"
 * static void	CRYPTO_WIPE(void *, size_t);
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* **************************** [v] SECRET [v] ****************************** */
#define CLIPBOARD_CLEAR_MS 30000 /* THE SECRET STAYS 30 SECONDS */

/* ONE MARK: A REGISTERED FORMAT WITH A DWORD VALUE */
static void
	LOCALFUNCTION__MARK(const WCHAR *NAME, DWORD VALUE)
{
	HGLOBAL	MEMORY;
	DWORD	*DATA;
	UINT	FORMAT;

	FORMAT = RegisterClipboardFormatW(NAME);

	if (FORMAT == 0)
		return ;

	MEMORY = GlobalAlloc(GMEM_MOVEABLE, sizeof(DWORD));

	if (MEMORY == NULL)
		return ;

	DATA = (DWORD *)GlobalLock(MEMORY);

	if (DATA == NULL)
	{
		GlobalFree(MEMORY);
		return ;
	}

	*DATA = VALUE;
	GlobalUnlock(MEMORY);

	if (SetClipboardData(FORMAT, MEMORY) == NULL)
		GlobalFree(MEMORY);
}

/* WAITS, THEN EMPTIES THE CLIPBOARD WHEN IT STILL HOLDS OUR SECRET */
static DWORD WINAPI
	LOCALFUNCTION__CLEAR_LATER(LPVOID PARAMETER)
{
	DWORD	SEQUENCE;

	SEQUENCE = (DWORD)(DWORD_PTR)PARAMETER;
	Sleep(CLIPBOARD_CLEAR_MS);

	if (
		(GetClipboardSequenceNumber() == SEQUENCE) &&
		OpenClipboard(NULL)
	)
	{
		EmptyClipboard();
		CloseClipboard();
	}

	return (0);
}

/* secret.copy {text} */
static char *
	CLIPBOARD_SECRET(wv_value *ARGS)
{
	WCHAR	*WIDE;
	WCHAR	*DATA;
	HGLOBAL	MEMORY;
	HANDLE	THREAD;
	size_t	BYTES;
	int		OK;

	WIDE = ARG_WIDE(ARGS, "text");

	if (WIDE == NULL)
		return (ANSWER_FAIL("args", "Nothing to copy"));

	BYTES = (wcslen(WIDE) + 1) * sizeof(WCHAR);
	MEMORY = GlobalAlloc(GMEM_MOVEABLE, BYTES);
	OK = 0;

	if ((MEMORY != NULL) && OpenClipboard(NULL))
	{
		DATA = (WCHAR *)GlobalLock(MEMORY);

		if (DATA != NULL)
		{
			memcpy(DATA, WIDE, BYTES);
			GlobalUnlock(MEMORY);
			EmptyClipboard();
			OK = (SetClipboardData(CF_UNICODETEXT, MEMORY) != NULL);
			LOCALFUNCTION__MARK(
				L"ExcludeClipboardContentFromMonitorProcessing",
				1
			);
			LOCALFUNCTION__MARK(L"CanIncludeInClipboardHistory", 0);
			LOCALFUNCTION__MARK(L"CanUploadToCloudClipboard", 0);
		}

		CloseClipboard();
	}

	if (!OK && (MEMORY != NULL))
		GlobalFree(MEMORY);

	CRYPTO_WIPE(WIDE, BYTES);
	free(WIDE);

	if (!OK)
		return (ANSWER_FAIL("clipboard", "The clipboard is busy"));

	THREAD = CreateThread(
		NULL,
		0,
		&LOCALFUNCTION__CLEAR_LATER,
		(LPVOID)(DWORD_PTR)GetClipboardSequenceNumber(),
		0,
		NULL
	);

	if (THREAD != NULL)
		CloseHandle(THREAD);

	return (ANSWER_OK_RAW("true"));
}
/* **************************** [^] SECRET [^] ****************************** */

#endif /* !CLIPBOARD_H */
