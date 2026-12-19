@echo off
rem ===========================================================================
rem  MAKE32.bat - builds the 32-bit QUANTUM_PLAN_SCOPE32.exe into SCOPE\bin32\
rem
rem  The same as MAKE.bat, with a 32-bit MinGW-w64, for old 32-bit PCs:
rem
rem  MINGW32  the bin folder of a 32-bit MinGW-w64 (i686). It goes first on
rem           the PATH, so a 64-bit gcc that is already there is not used.
rem
rem  It needs ..\WEBVIEW\ms.webview2\x86\WebView2Loader.dll.
rem ===========================================================================

setlocal
cd /d "%~dp0"

set MINGW32=C:\mingw32\bin
set DEFINES=-DWEBVIEW2_EMBED_LOADER=1 -DWEBVIEW2_MEMORY_MODULE=1
set LIBS=-lole32 -loleaut32 -luuid -lgdi32 -lshell32 -ladvapi32 -luser32 -lcomctl32 -lwbemuuid -lsetupapi

if not exist "%MINGW32%\gcc.exe" (
  echo gcc.exe is not in %MINGW32%. Set MINGW32 at the top of MAKE32.bat.
  exit /b 1
)
set PATH=%MINGW32%;%PATH%

set MACHINE=
for /f "delims=" %%m in ('gcc -dumpmachine') do set MACHINE=%%m
echo [gcc]  %MACHINE%
echo %MACHINE%| findstr /I /B "x86_64 amd64" >nul
if not errorlevel 1 (
  echo This gcc makes 64-bit exes. MAKE32 needs a 32-bit one ^(i686^).
  exit /b 1
)

if not exist bin32 mkdir bin32

echo [tool] html2c, pack
gcc ..\TOOLS\html2c.c -o bin32\html2c.exe -w
if errorlevel 1 exit /b 1
gcc ..\TOOLS\pack.c -o bin32\pack.exe -w
if errorlevel 1 exit /b 1

rem  The same types as Quantum Plan: every ..\TYPES\*.svg in one array.
echo [gen]  types.js from ..\TYPES\
bin32\pack.exe ..\TYPES qp_builtin_types > bin32\types.js
if errorlevel 1 exit /b 1

echo [gen]  FRONTEND.H from frontend\ and Quantum Plan's style.css
> FRONTEND.H echo /* FRONTEND.H - THE PAGE, COMPILED IN. MADE BY MAKE32.bat - DO NOT EDIT */
bin32\html2c.exe frontend\index.html FRONTEND_INDEX_HTML >> FRONTEND.H
if errorlevel 1 exit /b 1
bin32\html2c.exe ..\frontend\style.css FRONTEND_STYLE_CSS >> FRONTEND.H
if errorlevel 1 exit /b 1
bin32\html2c.exe bin32\types.js FRONTEND_TYPES_JS >> FRONTEND.H
if errorlevel 1 exit /b 1
bin32\html2c.exe frontend\scope.js FRONTEND_SCOPE_JS >> FRONTEND.H
if errorlevel 1 exit /b 1

rem  app.rc names its files relative to RESOURCES\, so windres runs there.
echo [rc]   icon, manifest, WebView2 loader, VERSIONINFO
pushd RESOURCES
windres  app.rc -o ..\bin32\app.res.o
if errorlevel 1 (
  popd
  exit /b 1
)
windres -c 65001 VERSIONINFO.rc -O coff -o ..\bin32\version.o
if errorlevel 1 (
  popd
  exit /b 1
)
popd

echo [exe]  QUANTUM_PLAN_SCOPE32.exe
gcc main.c ..\WEBVIEW\MemoryModule.c bin32\app.res.o bin32\version.o %DEFINES% -mwindows -w -static %LIBS% -o bin32\QUANTUM_PLAN_SCOPE32.exe
if errorlevel 1 exit /b 1

echo.
echo done - bin32\QUANTUM_PLAN_SCOPE32.exe
endlocal
exit /b 0
