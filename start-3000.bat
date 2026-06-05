@echo off
setlocal
cd /d "%~dp0"
set "PORT=3000"
echo Starting CYBERME on http://localhost:%PORT%
"D:\node.js\node.exe" "%~dp0server.js"
