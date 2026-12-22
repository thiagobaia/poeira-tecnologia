@echo off
rem Windows: dois cliques neste arquivo. Confere o Node e abre o assistente de instalação.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0docker\instalar-windows.ps1" %*
if errorlevel 1 pause
