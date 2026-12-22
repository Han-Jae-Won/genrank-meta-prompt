@echo off
chcp 65001 >nul
cd /d "%~dp0.."

if exist "..\webdrama-meta-prompt\.venv\Lib\site-packages\PySide6" (
    python -m PyInstaller --noconfirm --windowed --name CreativePromptStudio ^
      --paths "desktop" ^
      --paths "..\webdrama-meta-prompt\.venv\Lib\site-packages" ^
      --add-data "templates;templates" ^
      --exclude-module PySide6.QtWebEngineCore --exclude-module PySide6.QtWebEngineWidgets ^
      --exclude-module PySide6.QtQuick --exclude-module PySide6.QtQml --exclude-module PySide6.QtPdf ^
      desktop\app.py
    echo 빌드 완료: dist\CreativePromptStudio\CreativePromptStudio.exe
    goto :eof
)

if not exist ".venv\Scripts\python.exe" (
    python -m venv .venv
)
".venv\Scripts\pip.exe" install --trusted-host pypi.org --trusted-host files.pythonhosted.org -r requirements.txt pyinstaller
".venv\Scripts\pyinstaller.exe" --noconfirm --windowed --name CreativePromptStudio --paths "desktop" --add-data "templates;templates" desktop\app.py
echo 빌드 완료: dist\CreativePromptStudio\CreativePromptStudio.exe
