@echo off
rem Starts the website on this computer: database, API and pages. Close the three windows to stop it.
cd /d "%~dp0"
start "Manoj Jwala - database" /min C:\xampp\mysql\bin\mariadbd.exe --defaults-file="%~dp0.dev\mysql\my.ini" --bind-address=127.0.0.1 --innodb-buffer-pool-size=128M --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci --console
timeout /t 4 /nobreak >nul
start "Manoj Jwala - API" /min C:\xampp\php\php.exe -d upload_max_filesize=40M -d post_max_size=42M -S 127.0.0.1:8088 -t api/public api/public/router.php
start "Manoj Jwala - website" /min cmd /c npm --prefix web run dev
timeout /t 8 /nobreak >nul
start "" http://localhost:3000
