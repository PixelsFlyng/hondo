@echo off
cd /d "%~dp0"
echo Hondo en http://127.0.0.1:8790/ - para cerrar el servidor, Ctrl+C.
start "" "http://127.0.0.1:8790/"
python -m http.server 8790 --bind 127.0.0.1
