@echo off
title ArchiTrack Test Server
echo Starting ArchiTrack Test Server...
echo.

:: Check if Node.js is installed
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH!
    echo Please install Node.js from https://nodejs.org/ to run this server.
    echo.
    pause
    exit /b 1
)

:: Run the server
node server.js
pause
