@echo off
rem ===========================================================================
rem  MAKE.bat - builds QUANTUM_PLAN.exe into bin\
rem
rem  Everything it needs is in this folder:
rem    WEBVIEW\    the webview-c library (header only, plus MemoryModule.c)
rem    TOOLS\      html2c.c (files into C strings), pack.c (TYPES\ into one)
rem    RESOURCES\  icon, manifest, version info, the WebView2 loader resource
rem    TYPES\      the built-in types, one .svg each
rem
rem  Needs MinGW-w64 (WinLibs, msys2, w64devkit) with gcc and windres on
rem  PATH, 64-bit.
rem
rem  DEBUG  1 turns on F12 and right click > Inspect in the window.
rem
rem  The page in frontend\ and the types are compiled into the exe
rem  (FRONTEND.H), so bin\QUANTUM_PLAN.exe is the only file to copy.
rem ===========================================================================

setlocal
cd /d "%~dp0"

set DEBUG=0

set DEFINES=-DWEBVIEW2_EMBED_LOADER=1 -DWEBVIEW2_MEMORY_MODULE=1
if "%DEBUG%"=="1" set DEFINES=%DEFINES% -DQUANTUM_PLAN_DEBUG
set LIBS=-lole32 -lcomctl32 -loleaut32 -luuid -lgdi32 -lshell32 -ladvapi32 -lwinhttp -lbcrypt -luser32 -lwtsapi32

where gcc >nul 2>nul
if errorlevel 1 (
  echo gcc not found. Install MinGW-w64 and put its bin folder on the PATH.
  exit /b 1
)

rem  Only a gcc that makes 64-bit exes will do: a 32-bit one goes to MAKE32.
set MACHINE=
for /f "delims=" %%m in ('gcc -dumpmachine') do set MACHINE=%%m
echo [gcc]  %MACHINE%
echo %MACHINE%| findstr /I /B "x86_64 amd64" >nul
if errorlevel 1 (
  echo This gcc makes 32-bit exes. Use MAKE32.bat for those.
  exit /b 1
)

if not exist bin mkdir bin

echo [tool] html2c, pack
gcc TOOLS\html2c.c -o bin\html2c.exe -w
if errorlevel 1 exit /b 1
gcc TOOLS\pack.c -o bin\pack.exe -w
if errorlevel 1 exit /b 1

rem  The built-in types: every TYPES\*.svg in one JavaScript array.
echo [gen]  types.js from TYPES\
bin\pack.exe TYPES qp_builtin_types > bin\types.js
if errorlevel 1 exit /b 1

rem  The page's scripts, in the order they need each other.
echo [gen]  app.js from frontend\app\
copy /b frontend\app\bridge.js + frontend\app\core.js + frontend\app\ui.js + frontend\app\editor.js + frontend\app\inspector.js + frontend\app\views.js + frontend\app\project.js + frontend\app\script.js bin\app.js >nul
if errorlevel 1 exit /b 1

echo [gen]  FRONTEND.H from frontend\
> FRONTEND.H echo /* FRONTEND.H - THE PAGE, COMPILED IN. MADE BY MAKE.bat FROM frontend\ - DO NOT EDIT */
bin\html2c.exe frontend\index.html FRONTEND_INDEX_HTML >> FRONTEND.H
if errorlevel 1 exit /b 1
bin\html2c.exe frontend\style.css FRONTEND_STYLE_CSS >> FRONTEND.H
if errorlevel 1 exit /b 1
bin\html2c.exe frontend\js\JS.js FRONTEND_JS_JS >> FRONTEND.H
if errorlevel 1 exit /b 1
bin\html2c.exe frontend\lang.js FRONTEND_LANG_JS >> FRONTEND.H
if errorlevel 1 exit /b 1
bin\html2c.exe bin\types.js FRONTEND_TYPES_JS >> FRONTEND.H
if errorlevel 1 exit /b 1
bin\html2c.exe bin\app.js FRONTEND_APP_JS >> FRONTEND.H
if errorlevel 1 exit /b 1

rem  app.rc names its files relative to RESOURCES\, so windres runs there.
echo [rc]   icon, manifest, WebView2 loader
pushd RESOURCES
windres -DWV_ARCH_X64 app.rc -o ..\bin\app.res.o
if errorlevel 1 (
  popd
  exit /b 1
)

echo [rc]   VERSIONINFO
windres -c 65001 VERSIONINFO.rc -O coff -o ..\bin\version.o
if errorlevel 1 (
  popd
  exit /b 1
)
popd

echo [exe]  QUANTUM_PLAN.exe
gcc main.c MODULES\updater.c WEBVIEW\MemoryModule.c bin\app.res.o bin\version.o %DEFINES% -mwindows -w -static %LIBS% -o bin\QUANTUM_PLAN.exe
if errorlevel 1 exit /b 1

echo [scope] QUANTUM_PLAN_SCOPE.exe
call SCOPE\MAKE.bat
if errorlevel 1 exit /b 1
copy /y SCOPE\bin\QUANTUM_PLAN_SCOPE.exe bin\ >nul

echo.
echo done - bin\QUANTUM_PLAN.exe
endlocal
exit /b 0
