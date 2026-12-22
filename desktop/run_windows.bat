@echo off
chcp 65001 >nul
cd /d "%~dp0.."

if exist ".venv\Scripts\python.exe" (
    ".venv\Scripts\python.exe" desktop\app.py %*
    goto :eof
)

if exist "..\webdrama-meta-prompt\.venv\Scripts\python.exe" (
    "..\webdrama-meta-prompt\.venv\Scripts\python.exe" desktop\app.py %*
    goto :eof
)

python -c "import PySide6" >nul 2>nul
if %errorlevel% neq 0 (
    echo [첫 실행 준비] Python 가상환경 및 PySide6 GUI 패키지를 설치합니다...
    python -m venv .venv
    ".venv\Scripts\pip.exe" install -r requirements.txt
    ".venv\Scripts\python.exe" desktop\app.py %*
    goto :eof
)

python desktop\app.py %*
