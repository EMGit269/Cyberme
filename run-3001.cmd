@echo off
setlocal
title CYBERME 3001
cd /d "%~dp0"
set "PORT=3001"
echo CYBERME running on http://localhost:%PORT%
echo Keep this window open while using the app.
echo.
"D:\node.js\node.exe" "%~dp0server.js"
echo.
echo Server exited with code %errorlevel%.
pause
