@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js fehlt. Bitte von https://nodejs.org installieren (Version 20 oder neuer). & pause & exit /b)
if not exist .env if exist .env.example copy .env.example .env >nul
start "" http://localhost:3000
node server.js
pause
