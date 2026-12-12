@echo off
title ChromeOS Flex Lab Manager Server
cd /d "%~dp0"
if not exist "node_modules" (
    echo Installing required packages for the first time...
    call npm install
)
echo Starting Lab Manager Server...
start "" "http://localhost:3000"
call npm start
pause
