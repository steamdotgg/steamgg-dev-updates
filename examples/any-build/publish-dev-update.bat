@echo off
rem Works with any engine and any build system that can run a command (TeamCity, Unreal Horde,
rem Unity Build Automation, a scheduled task, or a person double-clicking after a build).
rem
rem 1. Download steamgg-dev-updates-windows-x64.exe from the releases page and put it next to this file.
rem 2. Copy dev-update.env.example to dev-update.env and fill it in. Keep dev-update.env out of
rem    version control: it holds the webhook URL.
rem 3. Call this file at the end of a successful build, in the folder of your project's workspace.
rem
rem Without --changes, the tool reads git, Perforce or Plastic from the current folder.
rem To send a list you wrote yourself instead, put one change per line in changes.txt and use:
rem   "%~dp0steamgg-dev-updates-windows-x64.exe" --env-file "%~dp0dev-update.env" --changes changes.txt

"%~dp0steamgg-dev-updates-windows-x64.exe" --env-file "%~dp0dev-update.env"

rem The tool never fails the build; this keeps it that way even if the file is missing.
exit /b 0
