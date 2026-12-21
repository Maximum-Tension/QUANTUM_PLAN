/******************************************************************************\
# H - WMI                                        #       Maximum Tension       #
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
|*|                         ASKING WINDOWS (WMI)                             |*|
|*|__________________________________________________________________________|*|
|*|             ________                                                     |*|
|*| WHAT IS IN THIS PC IS ASKED OF WMI, AS "SELECT ... FROM Win32_...". ONE  |*|
|*| QUERY CALLS A FUNCTION FOR EVERY ROW; THE ROW'S VALUES ARE READ WITH     |*|
|*| WMI_TEXT, WMI_NUMBER AND WMI_LIST (THEY GIVE UTF-8).                     |*|
|*|                                                                          |*|
|*| NOTHING HERE NEEDS AN ADMINISTRATOR. A CLASS THAT IS NOT THERE (AN OLD   |*|
|*| WINDOWS) SIMPLY GIVES NO ROWS.                                           |*|
|*|__________________________________________________________________________|*|
\******************************************************************************/

#ifndef WMI_H
#define WMI_H 202612 /* VERSION */

#ifndef COBJMACROS
#define COBJMACROS /* IWbemServices_ExecQuery() STYLE COM CALLS IN C */
#endif /* !COBJMACROS */

/* **************************** [v] INCLUDES [v] **************************** */
#include "../../SHARED/COMMON.H"
/******* "^^^^^^^^^^^^^^^^^^^^^^^"
 * static char	*WIDE_TO_UTF8(const WCHAR *);
 * static WCHAR	*UTF8_TO_WIDE(const char *);
 */
#include <wbemidl.h>
/******* "^^^^^^^^^^"
 * typedef	IWbemLocator;
 * typedef	IWbemServices;
 * typedef	IEnumWbemClassObject;
 * typedef	IWbemClassObject;
 * HRESULT	CoCreateInstance(REFCLSID, LPUNKNOWN, DWORD, REFIID, LPVOID *);
 * HRESULT	CoSetProxyBlanket(
 * 	IUnknown *, DWORD, DWORD, OLECHAR *, DWORD, DWORD, void *, DWORD
 * );
 */
/* **************************** [^] INCLUDES [^] **************************** */

/* ***************************** [v] STATE [v] ****************************** */
#define WMI_MAX_ROWS 4000 /* MORE THAN THIS FROM ONE QUERY IS NOT READ */

/* WHAT A QUERY CALLS FOR EVERY ROW */
typedef void	(*T_WMI_ROW)(IWbemClassObject *, void *);
/* ***************************** [^] STATE [^] ****************************** */

/* ***************************** [v] VALUES [v] ***************************** */
/*
 * A VALUE OF A ROW AS TEXT (UTF-8, A NEW TEXT: free() IT), TRIMMED. NUMBERS
 * ARE WRITTEN OUT. NULL: NOT THERE OR EMPTY.
 */
static char *
	WMI_TEXT(IWbemClassObject *ROW, const WCHAR *NAME)
{
	VARIANT	VALUE;
	char	*TEXT;
	char	*END;
	char	NUMBER[32];

	VariantInit(&VALUE);
	TEXT = NULL;

	if (FAILED(IWbemClassObject_Get(ROW, NAME, 0, &VALUE, NULL, NULL)))
		return (NULL);

	if ((VALUE.vt == VT_BSTR) && (VALUE.bstrVal != NULL))
		TEXT = WIDE_TO_UTF8(VALUE.bstrVal);
	else if ((VALUE.vt == VT_I4) || (VALUE.vt == VT_UI4))
	{
		snprintf(NUMBER, sizeof(NUMBER), "%lu", (unsigned long)VALUE.ulVal);
		TEXT = _strdup(NUMBER);
	}
	else if ((VALUE.vt == VT_BOOL) && VALUE.boolVal)
		TEXT = _strdup("1");
	else if (VALUE.vt == VT_BOOL)
		TEXT = _strdup("0");

	VariantClear(&VALUE);

	if (TEXT == NULL)
		return (NULL);

	/* WMI PADS SOME TEXTS WITH SPACES */
	END = TEXT + strlen(TEXT);

	while ((END > TEXT) && ((END[-1] == ' ') || (END[-1] == '\t')))
		*--END = '\0';

	while ((*TEXT == ' ') && (TEXT[1] != '\0'))
		memmove(TEXT, TEXT + 1, strlen(TEXT));

	if (TEXT[0] == '\0')
	{
		free(TEXT);
		return (NULL);
	}

	return (TEXT);
}

/*
 * A NUMBER OF A ROW (ALSO ONE WMI GIVES AS TEXT: THE 64 BIT ONES, SUCH AS
 * A DISK'S SIZE). 0 WHEN IT IS NOT THERE.
 */
static unsigned long long
	WMI_NUMBER(IWbemClassObject *ROW, const WCHAR *NAME)
{
	VARIANT				VALUE;
	unsigned long long	NUMBER;

	VariantInit(&VALUE);
	NUMBER = 0;

	if (FAILED(IWbemClassObject_Get(ROW, NAME, 0, &VALUE, NULL, NULL)))
		return (0);

	switch (VALUE.vt)
	{
		case (VT_BSTR):
		{
			if (VALUE.bstrVal != NULL)
				NUMBER = _wcstoui64(VALUE.bstrVal, NULL, 10);
		}
		break ;
		case (VT_I4):
		case (VT_UI4):
		case (VT_INT):
		case (VT_UINT):
		{
			NUMBER = VALUE.ulVal;
		}
		break ;
		case (VT_I2):
		case (VT_UI2):
		{
			NUMBER = VALUE.uiVal;
		}
		break ;
		case (VT_UI1):
		{
			NUMBER = VALUE.bVal;
		}
		break ;
		case (VT_I8):
		case (VT_UI8):
		{
			NUMBER = VALUE.ullVal;
		}
		break ;
		default:
		{}
	}

	VariantClear(&VALUE);
	return (NUMBER);
}

/*
 * AN ARRAY VALUE AS ONE TEXT (A NEW TEXT, OR NULL). AN ARRAY OF TEXTS IS
 * JOINED WITH ", " (FIRST ONLY: JUST THE FIRST ONE). AN ARRAY OF NUMBERS IS
 * TAKEN AS LETTERS, AS THE MONITORS' NAMES ARE GIVEN (WmiMonitorID).
 */
static char *
	WMI_LIST(IWbemClassObject *ROW, const WCHAR *NAME, int FIRST_ONLY)
{
	VARIANT	VALUE;
	LONG	LOW;
	LONG	HIGH;
	LONG	AT;
	WCHAR	LETTERS[256];
	BSTR	ONE;
	char	*TEXT;
	char	*PART;
	size_t	SIZE;
	int		COUNT;

	VariantInit(&VALUE);
	TEXT = NULL;

	if (
		FAILED(IWbemClassObject_Get(ROW, NAME, 0, &VALUE, NULL, NULL)) ||
		!(VALUE.vt & VT_ARRAY) ||
		(VALUE.parray == NULL) ||
		FAILED(SafeArrayGetLBound(VALUE.parray, 1, &LOW)) ||
		FAILED(SafeArrayGetUBound(VALUE.parray, 1, &HIGH))
	)
	{
		VariantClear(&VALUE);
		return (NULL);
	}

	if ((VALUE.vt & VT_TYPEMASK) == VT_BSTR)
	{
		SIZE = 0;

		for (AT = LOW; AT <= HIGH; AT++)
		{
			ONE = NULL;

			if (
				FAILED(SafeArrayGetElement(VALUE.parray, &AT, &ONE)) ||
				(ONE == NULL)
			)
				continue ;

			PART = WIDE_TO_UTF8(ONE);
			SysFreeString(ONE);

			if (PART == NULL)
				continue ;

			TEXT = (char *)realloc(TEXT, SIZE + strlen(PART) + 3);

			if (TEXT == NULL)
			{
				free(PART);
				break ;
			}

			if (SIZE > 0)
			{
				memcpy(TEXT + SIZE, ", ", 2);
				SIZE += 2;
			}

			memcpy(TEXT + SIZE, PART, strlen(PART) + 1);
			SIZE += strlen(PART);
			free(PART);

			if (FIRST_ONLY)
				break ;
		}
	}
	else
	{
		COUNT = 0;

		for (AT = LOW; (AT <= HIGH) && (COUNT < 255); AT++)
		{
			ULONG	NUMBER;

			NUMBER = 0;

			if ((VALUE.vt & VT_TYPEMASK) == VT_UI2)
			{
				USHORT	SHORT_ONE;

				SHORT_ONE = 0;
				SafeArrayGetElement(VALUE.parray, &AT, &SHORT_ONE);
				NUMBER = SHORT_ONE;
			}
			else if ((VALUE.vt & VT_TYPEMASK) == VT_UI1)
			{
				BYTE	BYTE_ONE;

				BYTE_ONE = 0;
				SafeArrayGetElement(VALUE.parray, &AT, &BYTE_ONE);
				NUMBER = BYTE_ONE;
			}
			else
				SafeArrayGetElement(VALUE.parray, &AT, &NUMBER);

			if (NUMBER == 0)
				break ;

			LETTERS[COUNT++] = (WCHAR)NUMBER;
		}

		LETTERS[COUNT] = L'\0';

		if (COUNT > 0)
			TEXT = WIDE_TO_UTF8(LETTERS);
	}

	VariantClear(&VALUE);
	return (TEXT);
}
/* ***************************** [^] VALUES [^] ***************************** */

/* ***************************** [v] QUERY [v] ****************************** */
/*
 * RUNS ONE WQL QUERY IN A NAMESPACE (L"ROOT\\CIMV2", L"ROOT\\WMI" ...)
 * AND CALLS EACH(ROW, USERDATA) FOR EVERY ROW. THE CALLING THREAD MUST
 * HAVE CALLED CoInitializeEx. ANSWERS HOW MANY ROWS THERE WERE.
 */
static int
	WMI_QUERY(
		const WCHAR *SPACE,
		const WCHAR *QUERY,
		T_WMI_ROW EACH,
		void *USERDATA
	)
{
	IWbemLocator			*LOCATOR;
	IWbemServices			*SERVICES;
	IEnumWbemClassObject	*ROWS;
	IWbemClassObject		*ROW;
	BSTR					SPACE_TEXT;
	BSTR					LANGUAGE;
	BSTR					QUERY_TEXT;
	ULONG					GOT;
	int						COUNT;

	LOCATOR = NULL;
	SERVICES = NULL;
	ROWS = NULL;
	COUNT = 0;

	if (
		FAILED(
			CoCreateInstance(
				&CLSID_WbemLocator,
				NULL,
				CLSCTX_INPROC_SERVER,
				&IID_IWbemLocator,
				(void **)&LOCATOR
			)
		)
	)
		return (0);

	SPACE_TEXT = SysAllocString(SPACE);
	LANGUAGE = SysAllocString(L"WQL");
	QUERY_TEXT = SysAllocString(QUERY);

	if (
		SUCCEEDED(
			IWbemLocator_ConnectServer(
				LOCATOR, SPACE_TEXT, NULL, NULL, NULL, 0, NULL, NULL,
				&SERVICES
			)
		)
	)
	{
		CoSetProxyBlanket(
			(IUnknown *)SERVICES,
			RPC_C_AUTHN_WINNT,
			RPC_C_AUTHZ_NONE,
			NULL,
			RPC_C_AUTHN_LEVEL_CALL,
			RPC_C_IMP_LEVEL_IMPERSONATE,
			NULL,
			EOAC_NONE
		);

		if (
			SUCCEEDED(
				IWbemServices_ExecQuery(
					SERVICES,
					LANGUAGE,
					QUERY_TEXT,
					WBEM_FLAG_FORWARD_ONLY | WBEM_FLAG_RETURN_IMMEDIATELY,
					NULL,
					&ROWS
				)
			)
		)
		{
			while (
				(COUNT < WMI_MAX_ROWS) &&
				SUCCEEDED(
					IEnumWbemClassObject_Next(ROWS, 10000, 1, &ROW, &GOT)
				) &&
				(GOT == 1)
			)
			{
				EACH(ROW, USERDATA);
				IWbemClassObject_Release(ROW);
				COUNT++;
			}

			IEnumWbemClassObject_Release(ROWS);
		}

		IWbemServices_Release(SERVICES);
	}

	SysFreeString(SPACE_TEXT);
	SysFreeString(LANGUAGE);
	SysFreeString(QUERY_TEXT);
	IWbemLocator_Release(LOCATOR);
	return (COUNT);
}
/* ***************************** [^] QUERY [^] ****************************** */

#endif /* !WMI_H */
