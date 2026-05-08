@echo off
title WorkGuide Industrial
color 0A

echo.
echo  ============================================
echo   WorkGuide Industrial - Avvio Server
echo  ============================================
echo.

REM Start Ollama in background (se non già in esecuzione)
tasklist /fi "imagename eq ollama.exe" 2>nul | find /i "ollama.exe" >nul
if errorlevel 1 (
    echo  Avvio Ollama...
    start /min "" "%LOCALAPPDATA%\Programs\Ollama\ollama.exe" serve
    timeout /t 3 /nobreak >nul
) else (
    echo  Ollama gia' in esecuzione.
)

REM Change to project directory
cd /d "%~dp0"

echo  Avvio server WorkGuide (HTTPS)...
echo.
echo  ============================================
echo  Server disponibile su:
echo  PC:      https://localhost:3000
echo  iPhone:  https://192.168.0.251:3000
echo  Camera:  https://192.168.0.251:3000/camera
echo  ============================================
echo.

node server\index.js

pause
