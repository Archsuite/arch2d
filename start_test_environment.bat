@echo off
cls
echo =========================================================
echo               ZyneCAD Live Test Environment
echo =========================================================
echo   [1] Launch Live Desktop App (Electron + Hot-Reload)
echo   [2] Launch Live Web App (Browser on localhost:8080)
echo   [3] Exit
echo =========================================================
echo.
set /p choice="Select an option (1, 2, or 3): "

if "%choice%"=="1" (
    echo Starting Live Desktop Environment...
    call npm run electron:dev
) else if "%choice%"=="2" (
    echo Starting Live Web Browser Environment...
    call npm run dev -- --host --open --port 8080
) else (
    exit
)
pause
