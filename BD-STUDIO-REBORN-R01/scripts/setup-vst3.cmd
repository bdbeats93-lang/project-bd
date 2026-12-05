@echo off
setlocal
cd /d "%~dp0"
echo O BD STUDIO vai descarregar o motor VST3 dos fornecedores oficiais.
echo Nao altera o Python do sistema e nao instala plugins.
echo.
choice /C SN /N /M "Continuar? [S/N] "
if errorlevel 2 exit /b 0
set "ELECTRON_RUN_AS_NODE=1"
"%~dp0BD STUDIO QA.exe" "%~dp0resources\app\electron\win-vst-runtime.cjs"
set "BD_STATUS=%ERRORLEVEL%"
echo.
pause
exit /b %BD_STATUS%
