@echo off
rem Plastic SCM / Unity Version Control, common for Unity projects.
rem Run in the folder of a workspace that is logged in (cm must work there).
rem
rem   DEV_UPDATE_FROM            The newest changeset of the previous published build (not included).
rem   DEV_UPDATE_TO              The newest changeset in this build. Default: the newest on the branch.
rem   DEV_UPDATE_PLASTIC_BRANCH  The branch, as cm writes it (main, main/release). Default: main
rem
rem Without DEV_UPDATE_FROM only one changeset is sent. Most build systems can pass the previous
rem build's changeset; if yours cannot, keep it in a file as below.

set LAST_FILE=%~dp0last-published-changeset.txt
if exist "%LAST_FILE%" set /p DEV_UPDATE_FROM=<"%LAST_FILE%"
for /f %%c in ('cm find changeset "where branch = 'main' order by changesetid desc limit 1" --format^={changesetid} --nototal') do set DEV_UPDATE_TO=%%c

"%~dp0steamgg-dev-updates-windows-x64.exe" --source plastic --env-file "%~dp0dev-update.env"
if defined DEV_UPDATE_TO > "%LAST_FILE%" echo %DEV_UPDATE_TO%

exit /b 0
