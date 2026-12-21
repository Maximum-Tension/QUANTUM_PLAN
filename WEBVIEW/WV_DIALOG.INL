/******************************************************************************\
# INL - WV_DIALOG                                #       Maximum Tension       #
################################################################################
#                                                #      -__            __-     #
# Teoman Deniz                                   #  :    :!1!-_    _-!1!:    : #
# maximum-tension.com                            #  ::                      :: #
#                                                #  :!:    : :: : :  :  ::::!: #
# +.....................++.....................+ #   :!:: :!:!1:!:!::1:::!!!:  #
# : C - Maximum Tension :: Create - 2026/09/30 : #   ::!::!!1001010!:!11!!::   #
# :---------------------::---------------------: #   :!1!!11000000000011!!:    #
# : License - MIT       :: Update - 2026/12/20 : #    ::::!!!1!!1!!!1!!!::     #
# +.....................++.....................+ #       ::::!::!:::!::::      #
\******************************************************************************/
/* ---------------------------------------------------------------------------
 * WV_DIALOG.INL - file open / save / message dialogs
 *
 * IFileDialog declarations for MinGW plus webview_dialog().
 *
 * Included by WEBVIEW.H. Not meant to be compiled on its own.
 * -------------------------------------------------------------------------*/

/* These are missing parts from MinGW */
#ifndef __IFileDialog_INTERFACE_DEFINED__
#define __IFileDialog_INTERFACE_DEFINED__
enum _FILEOPENDIALOGOPTIONS
{
	FOS_OVERWRITEPROMPT = 0X2,
	FOS_STRICTFILETYPES = 0X4,
	FOS_NOCHANGEDIR = 0X8,
	FOS_PICKFOLDERS = 0X20,
	FOS_FORCEFILESYSTEM = 0X40,
	FOS_ALLNONSTORAGEITEMS = 0X80,
	FOS_NOVALIDATE = 0X100,
	FOS_ALLOWMULTISELECT = 0X200,
	FOS_PATHMUSTEXIST = 0X800,
	FOS_FILEMUSTEXIST = 0X1000,
	FOS_CREATEPROMPT = 0X2000,
	FOS_SHAREAWARE = 0X4000,
	FOS_NOREADONLYRETURN = 0X8000,
	FOS_NOTESTFILECREATE = 0X10000,
	FOS_HIDEMRUPLACES = 0X20000,
	FOS_HIDEPINNEDPLACES = 0X40000,
	FOS_NODEREFERENCELINKS = 0X100000,
	FOS_DONTADDTORECENT = 0X2000000,
	FOS_FORCESHOWHIDDEN = 0X10000000,
	FOS_DEFAULTNOMINIMODE = 0X20000000,
	FOS_FORCEPREVIEWPANEON = 0X40000000
};
typedef DWORD FILEOPENDIALOGOPTIONS;
typedef enum FDAP
{
	FDAP_BOTTOM = 0,
	FDAP_TOP = 1
}	FDAP;
DEFINE_GUID(
	IID_IFileDialog,
	0X42F85136,
	0XDB7E,
	0X439C,
	0X85,
	0XF1,
	0XE4,
	0X07,
	0X5D,
	0X13,
	0X5F,
	0XC8
);
typedef struct IFileDialogVtbl
{
	BEGIN_INTERFACE
	HRESULT	(STDMETHODCALLTYPE *QueryInterface)(
		IFileDialog *This, REFIID riid, void **ppvObject
	);
	ULONG	(STDMETHODCALLTYPE *AddRef)(IFileDialog *This);
	ULONG	(STDMETHODCALLTYPE *Release)(IFileDialog *This);
	HRESULT	(STDMETHODCALLTYPE *Show)(IFileDialog *This, HWND hwndOwner);
	HRESULT	(STDMETHODCALLTYPE *SetFileTypes)(
		IFileDialog *This,
		UINT cFileTypes,
		const COMDLG_FILTERSPEC *rgFilterSpec
	);
	HRESULT	(STDMETHODCALLTYPE *SetFileTypeIndex)(
		IFileDialog *This, UINT iFileType
	);
	HRESULT	(STDMETHODCALLTYPE *GetFileTypeIndex)(
		IFileDialog *This, UINT *piFileType
	);
	HRESULT	(STDMETHODCALLTYPE *Advise)(
		IFileDialog *This, IFileDialogEvents *pfde, DWORD *pdwCookie
	);
	HRESULT	(STDMETHODCALLTYPE *Unadvise)(IFileDialog *This, DWORD dwCookie);
	HRESULT	(STDMETHODCALLTYPE *SetOptions)(
		IFileDialog *This, FILEOPENDIALOGOPTIONS fos
	);
	HRESULT	(STDMETHODCALLTYPE *GetOptions)(
		IFileDialog *This, FILEOPENDIALOGOPTIONS *pfos
	);
	HRESULT	(STDMETHODCALLTYPE *SetDefaultFolder)(
		IFileDialog *This, IShellItem *psi
	);
	HRESULT	(STDMETHODCALLTYPE *SetFolder)(IFileDialog *This, IShellItem *psi);
	HRESULT	(STDMETHODCALLTYPE *GetFolder)(
		IFileDialog *This, IShellItem **ppsi
	);
	HRESULT	(STDMETHODCALLTYPE *GetCurrentSelection)(
		IFileDialog *This, IShellItem **ppsi
	);
	HRESULT	(STDMETHODCALLTYPE *SetFileName)(
		IFileDialog *This, LPCWSTR pszName
	);
	HRESULT	(STDMETHODCALLTYPE *GetFileName)(
		IFileDialog *This, LPWSTR *pszName
	);
	HRESULT	(STDMETHODCALLTYPE *SetTitle)(IFileDialog *This, LPCWSTR pszTitle);
	HRESULT	(STDMETHODCALLTYPE *SetOkButtonLabel)(
		IFileDialog *This, LPCWSTR pszText
	);
	HRESULT	(STDMETHODCALLTYPE *SetFileNameLabel)(
		IFileDialog *This, LPCWSTR pszLabel
	);
	HRESULT	(STDMETHODCALLTYPE *GetResult)(
		IFileDialog *This, IShellItem **ppsi
	);
	HRESULT	(STDMETHODCALLTYPE *AddPlace)(
		IFileDialog *This, IShellItem *psi, FDAP fdap
	);
	HRESULT	(STDMETHODCALLTYPE *SetDefaultExtension)(
		IFileDialog *This, LPCWSTR pszDefaultExtension
	);
	HRESULT	(STDMETHODCALLTYPE *Close)(IFileDialog *This, HRESULT hr);
	HRESULT	(STDMETHODCALLTYPE *SetClientGuid)(IFileDialog *This, REFGUID guid);
	HRESULT	(STDMETHODCALLTYPE *ClearClientData)(IFileDialog *This);
	HRESULT	(STDMETHODCALLTYPE *SetFilter)(
		IFileDialog *This, IShellItemFilter *pFilter
	);
	END_INTERFACE
}	IFileDialogVtbl;
interface IFileDialog
{
	CONST_VTBL IFileDialogVtbl *lpVtbl;
};
DEFINE_GUID(
	IID_IFileOpenDialog,
	0XD57C7288,
	0XD4AD,
	0X4768,
	0XBE,
	0X02,
	0X9D,
	0X96,
	0X95,
	0X32,
	0XD9,
	0X60
);
DEFINE_GUID(
	IID_IFileSaveDialog,
	0X84BCCD23,
	0X5FDE,
	0X4CDB,
	0XAE,
	0XA4,
	0XAF,
	0X64,
	0XB8,
	0X3D,
	0X78,
	0XAB
);
#endif /* !__IFileDialog_INTERFACE_DEFINED__ */

WEBVIEW_API void
	webview_dialog(
		struct webview *w,
		enum webview_dialog_type dlgtype,
		int flags,
		const char *title,
		const char *arg,
		char *result,
		size_t resultsz
	)
{
	if (
		dlgtype == WEBVIEW_DIALOG_TYPE_OPEN ||
		dlgtype == WEBVIEW_DIALOG_TYPE_SAVE
	)
	{
		IFileDialog				*dlg = NULL;
		IShellItem				*res = NULL;
		WCHAR					*ws = NULL;
		char					*s = NULL;
		FILEOPENDIALOGOPTIONS	opts = 0, add_opts = 0;

		if (dlgtype == WEBVIEW_DIALOG_TYPE_OPEN)
		{
			if (
				CoCreateInstance(
					iid_unref(&CLSID_FileOpenDialog),
					NULL,
					CLSCTX_INPROC_SERVER,
					iid_unref(&IID_IFileOpenDialog),
					(void **)&dlg
				) != S_OK
			)
				goto error_dlg;

			if (flags & WEBVIEW_DIALOG_FLAG_DIRECTORY)
				add_opts |= FOS_PICKFOLDERS;

			add_opts |= FOS_NOCHANGEDIR | FOS_ALLNONSTORAGEITEMS |
				FOS_NOVALIDATE | FOS_PATHMUSTEXIST | FOS_FILEMUSTEXIST |
				FOS_SHAREAWARE | FOS_NOTESTFILECREATE | FOS_NODEREFERENCELINKS |
				FOS_FORCESHOWHIDDEN | FOS_DEFAULTNOMINIMODE;
		}
		else
		{
			if (
				CoCreateInstance(
					iid_unref(&CLSID_FileSaveDialog),
					NULL,
					CLSCTX_INPROC_SERVER,
					iid_unref(&IID_IFileSaveDialog),
					(void **)&dlg
				) != S_OK
			)
				goto error_dlg;

			add_opts |= FOS_OVERWRITEPROMPT | FOS_NOCHANGEDIR |
				FOS_ALLNONSTORAGEITEMS | FOS_NOVALIDATE | FOS_SHAREAWARE |
				FOS_NOTESTFILECREATE | FOS_NODEREFERENCELINKS |
				FOS_FORCESHOWHIDDEN | FOS_DEFAULTNOMINIMODE;
		}

		if (dlg->lpVtbl->GetOptions(dlg, &opts) != S_OK)
			goto error_dlg;

		opts &= ~FOS_NOREADONLYRETURN;
		opts |= add_opts;

		if (dlg->lpVtbl->SetOptions(dlg, opts) != S_OK)
			goto error_dlg;

		/* A TITLE OF ITS OWN (ELSE WINDOWS' "OPEN" / "SAVE AS") */
		if (title != NULL && *title != '\0')
		{
			WCHAR	*wtitle = webview_to_utf16(title);

			if (wtitle != NULL)
			{
				dlg->lpVtbl->SetTitle(dlg, wtitle);
				GlobalFree(wtitle);
			}
		}

		/*
		 * arg: THE FILE NAME IT STARTS WITH. ITS ENDING ("Test.qplan.png":
		 * EVERYTHING FROM THE FIRST DOT) IS THE FILE TYPE, NEXT TO "ALL FILES".
		 */
		if (arg != NULL && *arg != '\0')
		{
			WCHAR		*wname = webview_to_utf16(arg);
			WCHAR		spec[128];
			const WCHAR	*dot;

			if (wname != NULL)
			{
				dlg->lpVtbl->SetFileName(dlg, wname);
				dot = wcschr(wname, L'.');

				if (dot != NULL && dot[1] != L'\0' && wcslen(dot) < 100)
				{
					COMDLG_FILTERSPEC	types[2];

					swprintf(spec, 128, L"*%ls", dot);
					types[0].pszName = spec;
					types[0].pszSpec = spec;
					types[1].pszName = L"*.*";
					types[1].pszSpec = L"*.*";
					dlg->lpVtbl->SetFileTypes(dlg, 2, types);
				}

				GlobalFree(wname);
			}
		}

		if (dlg->lpVtbl->Show(dlg, w->priv.hwnd) != S_OK)
			goto error_dlg;

		if (dlg->lpVtbl->GetResult(dlg, &res) != S_OK)
			goto error_dlg;

		if (res->lpVtbl->GetDisplayName(res, SIGDN_FILESYSPATH, &ws) != S_OK)
			goto error_result;

		s = webview_from_utf16(ws);
		strncpy(result, s, resultsz);
		result[resultsz - 1] = '\0';
		CoTaskMemFree(ws);
error_result:
		res->lpVtbl->Release(res);
error_dlg:
		dlg->lpVtbl->Release(dlg);
		return ;
	}
	else if (dlgtype == WEBVIEW_DIALOG_TYPE_ALERT)
	{
#if 0
    /* MinGW often doesn't contain TaskDialog, we'll use MessageBox for now */
    WCHAR	*wtitle = webview_to_utf16(title);
    WCHAR	*warg = webview_to_utf16(arg);
    TaskDialog(w->priv.hwnd, NULL, NULL, wtitle, warg, 0, NULL, NULL);
    GlobalFree(warg);
    GlobalFree(wtitle);
#else /* !0 */
		UINT	type = MB_OK;

		switch (flags & WEBVIEW_DIALOG_FLAG_ALERT_MASK)
		{
			case WEBVIEW_DIALOG_FLAG_INFO:
				type |= MB_ICONINFORMATION;
				break ;
			case WEBVIEW_DIALOG_FLAG_WARNING:
				type |= MB_ICONWARNING;
				break ;
			case WEBVIEW_DIALOG_FLAG_ERROR:
				type |= MB_ICONERROR;
				break ;
		}

		MessageBox(w->priv.hwnd, arg, title, type);
#endif /* 0 */
	}
}
