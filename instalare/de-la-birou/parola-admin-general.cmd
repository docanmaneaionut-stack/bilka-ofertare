@echo off
rem Porneste parola-admin-general.sh cu bash-ul venit cu Git. Se ruleaza cu dublu clic, de catre Ionut.
rem Fereastra ramane deschisa pana la apasarea unei taste, ca rezultatul sa poata fi citit.
chcp 65001 >nul
set "BASH_GIT=%ProgramFiles%\Git\bin\bash.exe"
if not exist "%BASH_GIT%" set "BASH_GIT=%LocalAppData%\Programs\Git\bin\bash.exe"
if exist "%BASH_GIT%" ("%BASH_GIT%" "%~dp0parola-admin-general.sh") else (echo Nu gasesc bash-ul venit cu Git. Instaleaza Git pentru Windows si incearca din nou.)
echo.
pause
