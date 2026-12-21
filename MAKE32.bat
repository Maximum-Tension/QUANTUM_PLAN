@echo off
rem ===========================================================================
rem  MAKE32.bat - builds the 32-bit QUANTUM_PLAN32.exe into bin32\
rem
rem  The same as MAKE.bat, with a 32-bit MinGW-w64:
rem
rem  MINGW32  the bin folder of a 32-bit MinGW-w64 (i686). It goes first on
rem           the PATH, so a 64-bit gcc that is already there is not used.
rem  DEBUG    1 turns on F12 and right click > Inspect in the window.
rem
rem  It needs WEBVIEW\ms.webview2\x86\WebView2Loader.dll, the 32-bit loader
rem  from the WebView2 SDK (the 64-bit one is in x64\).
rem
rem  The release file is QUANTUM_PLAN32.exe: the updater of a 32-bit exe
rem  only ever installs QUANTUM_PLAN32.exe, so it stays 32-bit.
rem ===========================================================================

setlocal
cd /d "%~dp0"

set MINGW32=C:\mingw32\bin
set DEBUG=0

set DEFINES=-DWEBVIEW2_EMBED_LOADER=1 -DWEBVIEW2_MEMORY_MODULE=1
if "%DEBUG%"=="1" set DEFINES=%DEFINES% -DQUANTUM_PLAN_DEBUG
set LIBS=-lole32 -lcomctl32 -loleaut32 -luuid -lgdi32 -lshell32 -ladvapi32 -lwinhttp -lbcrypt -luser32 -lwtsapi32

if not exist "%MINGW32%\gcc.exe" (
  echo gcc.exe is not in %MINGW32%. Set MINGW32 at the top of MAKE32.bat.
  exit /b 1
)
set PATH=%MINGW32%;%PATH%

rem  Only a gcc that makes 32-bit exes will do.
set MACHINE=
for /f "delims=" %%m in ('gcc -dumpmachine') do set MACHINE=%%m
if "%MACHINE%"=="" (
  echo gcc in %MINGW32% did not run.
  exit /b 1
)
echo [gcc]  %MACHINE%
echo %MACHINE%| findstr /I /B "x86_64 amd64" >nul
if not errorlevel 1 (
  echo This gcc makes 64-bit exes. MAKE32 needs a 32-bit one ^(i686^).
  exit /b 1
)

if not exist WEBVIEW\ms.webview2\x86\WebView2Loader.dll (
  echo WEBVIEW\ms.webview2\x86\WebView2Loader.dll is missing.
  echo Copy it from the x86 folder of the WebView2 SDK.
  exit /b 1
)

if not exist bin32 mkdir bin32

echo [tool] html2c, pack
gcc TOOLS\html2c.c -o bin32\html2c.exe -w
if errorlevel 1 exit /b 1
gcc TOOLS\pack.c -o bin32\pack.exe -w
if errorlevel 1 exit /b 1

rem  The built-in types: every TYPES\*.svg in one JavaScript array.
echo [gen]  types.js from TYPES\
bin32\pack.exe TYPES qp_builtin_types > bin32\types.js
if errorlevel 1 exit /b 1

rem  The page's scripts, in the order they need each other.
echo [gen]  app.js from frontend\app\
copy /b frontend\app\bridge.js + frontend\app\core.js + frontend\app\ui.js + frontend\app\editor.js + frontend\app\inspector.js + frontend\app\views.js + frontend\app\project.js + frontend\app\script.js bin32\app.js >nul
if errorlevel 1 exit /b 1

echo [gen]  FRONTEND.H from frontend\
> FRONTEND.H echo /* FRONTEND.H - THE PAGE, COMPILED IN. MADE BY MAKE32.bat FROM frontend\ - DO NOT EDIT */
bin32\html2c.exe frontend\index.html FRONTEND_INDEX_HTML >> FRONTEND.H
if errorlevel 1 exit /b 1
bin32\html2c.exe frontend\style.css FRONTEND_STYLE_CSS >> FRONTEND.H
if errorlevel 1 exit /b 1
bin32\html2c.exe frontend\js\JS.js FRONTEND_JS_JS >> FRONTEND.H
if errorlevel 1 exit /b 1
bin32\html2c.exe frontend\lang.js FRONTEND_LANG_JS >> FRONTEND.H
if errorlevel 1 exit /b 1
bin32\html2c.exe bin32\types.js FRONTEND_TYPES_JS >> FRONTEND.H
if errorlevel 1 exit /b 1
bin32\html2c.exe bin32\app.js FRONTEND_APP_JS >> FRONTEND.H
if errorlevel 1 exit /b 1

rem  No -DWV_ARCH_X64: the 32-bit WebView2 loader goes in.
echo [rc]   icon, manifest, WebView2 loader ^(x86^)
pushd RESOURCES
windres app.rc -o ..\bin32\app.res.o
if errorlevel 1 (
  popd
  exit /b 1
)

echo [rc]   VERSIONINFO
windres -c 65001 VERSIONINFO.rc -O coff -o ..\bin32\version.o
if errorlevel 1 (
  popd
  exit /b 1
)
popd

echo [exe]  QUANTUM_PLAN32.exe
gcc main.c MODULES\updater.c WEBVIEW\MemoryModule.c bin32\app.res.o bin32\version.o %DEFINES% -mwindows -w -static %LIBS% -o bin32\QUANTUM_PLAN32.exe
if errorlevel 1 exit /b 1

echo [scope] QUANTUM_PLAN_SCOPE32.exe
call SCOPE\MAKE32.bat
if errorlevel 1 exit /b 1
copy /y SCOPE\bin32\QUANTUM_PLAN_SCOPE32.exe bin32\ >nul

echo.
echo done - bin32\QUANTUM_PLAN32.exe
endlocal
exit /b 0
