@echo off
setlocal
cd /d "%~dp0"
set PYTHONUTF8=1
py -3 -m venv .venv
if errorlevel 1 goto fail
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto fail
".venv\Scripts\python.exe" -c "import sys; sys.path.insert(0,'engine'); import smartscan; print('OCR:',smartscan.locate_ocr()); print('QR:',smartscan.QR().backend)"
if errorlevel 1 (
 echo.
 echo Tesseract OCR kurulu degilse README.txt dosyasindaki baglantidan kur.
 echo Daha sonra KUR.cmd dosyasini yeniden calistir.
 exit /b 1
)
echo Kurulum tamamlandi. TEST.cmd veya TARA.cmd ile devam edin.
exit /b 0
:fail
echo Python veya paket kurulumu basarisiz.
exit /b 1
