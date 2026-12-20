@echo off
echo === Searching ALL files for OpenCAD / old name references ===
echo.
echo --- Checking: OpenCAD Studio ---
findstr /sin /c:"OpenCAD Studio" src\app\CADApplication.js src\app\init.js index.html 2>nul
findstr /sin /c:"OpenCAD" src\app\CADApplication.js src\app\init.js index.html 2>nul
echo.
echo --- Checking: LibreCAD ---
findstr /sin /c:"LibreCAD" src\app\CADApplication.js src\app\init.js index.html 2>nul
echo.
echo --- Checking: Web-based CAD ---
findstr /sin /c:"Web-based CAD" src\app\CADApplication.js src\app\init.js index.html 2>nul
echo.
echo --- Checking: Version 1.0 ---
findstr /sin /c:"Version 1.0" src\app\CADApplication.js src\app\init.js index.html 2>nul
echo.
echo --- Checking title tag in index.html ---
findstr /n /i "title" index.html 2>nul
echo.
echo --- Searching for About dialog in CADApplication.js ---
findstr /n /i "showAbout\|doAbout\|about.*modal\|h3.*CAD\|appVersion" src\app\CADApplication.js 2>nul
echo.
echo === Done ===
