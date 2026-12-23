@echo off
setlocal
cd /d "%~dp0"
set PYTHONUTF8=1
if not exist ".venv\Scripts\python.exe" (
 echo Once KUR.cmd calistirin.
 exit /b 1
)
".venv\Scripts\python.exe" agent\scan_agent.py %*
exit /b %ERRORLEVEL%
