@echo off
rem ===========================================================================
rem  MAKE.bat - builds QUANTUM_PLAN_SCOPE.exe into SCOPE\bin\
rem
rem  SCOPE uses what is next to it in the repository: ..\WEBVIEW\, ..\TOOLS\,
rem  ..\TYPES\, ..\SHARED\, ..\MODULES\ANSWER.H and ..\frontend\style.css.
rem
rem  Needs MinGW-w64 with gcc and windres on PATH, 64-bit. MAKE32.bat makes
rem  the 32-bit one, for old PCs.
rem ===========================================================================

setlocal
cd /d "%~dp0"

set DEFINES=-DWEBVIEW2_EMBED_LOADER=1 -DWEBVIEW2_MEMORY_MODULE=1
set LIBS=-lole32 -loleaut32 -luuid -lgdi32 -lshell32 -ladvapi32 -luser32 -lcomctl32 -lwbemuuid -lsetupapi

where gcc >nul 2>nul
if errorlevel 1 (
  echo gcc not found. Install MinGW-w64 and put its bin folder on the PATH.
  exit /b 1
)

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
gcc ..\TOOLS\html2c.c -o bin\html2c.exe -w
if errorlevel 1 exit /b 1
gcc ..\TOOLS\pack.c -o bin\pack.exe -w
if errorlevel 1 exit /b 1

rem  The same types as Quantum Plan: every ..\TYPES\*.svg in one array.
echo [gen]  types.js from ..\TYPES\
bin\pack.exe ..\TYPES qp_builtin_types > bin\types.js
if errorlevel 1 exit /b 1

echo [gen]  FRONTEND.H from frontend\ and Quantum Plan's style.css
> FRONTEND.H echo /* FRONTEND.H - THE PAGE, COMPILED IN. MADE BY MAKE.bat - DO NOT EDIT */
bin\html2c.exe frontend\index.html FRONTEND_INDEX_HTML >> FRONTEND.H
if errorlevel 1 exit /b 1
bin\html2c.exe ..\frontend\style.css FRONTEND_STYLE_CSS >> FRONTEND.H
if errorlevel 1 exit /b 1
bin\html2c.exe bin\types.js FRONTEND_TYPES_JS >> FRONTEND.H
if errorlevel 1 exit /b 1
bin\html2c.exe frontend\scope.js FRONTEND_SCOPE_JS >> FRONTEND.H
if errorlevel 1 exit /b 1

rem  app.rc names its files relative to RESOURCES\, so windres runs there.
echo [rc]   icon, manifest, WebView2 loader, VERSIONINFO
pushd RESOURCES
windres -DWV_ARCH_X64 app.rc -o ..\bin\app.res.o
if errorlevel 1 (
  popd
  exit /b 1
)
windres -c 65001 VERSIONINFO.rc -O coff -o ..\bin\version.o
if errorlevel 1 (
  popd
  exit /b 1
)
popd

echo [exe]  QUANTUM_PLAN_SCOPE.exe
gcc main.c ..\WEBVIEW\MemoryModule.c bin\app.res.o bin\version.o %DEFINES% -mwindows -w -static %LIBS% -o bin\QUANTUM_PLAN_SCOPE.exe
if errorlevel 1 exit /b 1

echo.
echo done - bin\QUANTUM_PLAN_SCOPE.exe
endlocal
exit /b 0
