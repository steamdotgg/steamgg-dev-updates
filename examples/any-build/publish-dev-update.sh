#!/bin/sh
# Works with any engine and any build system that can run a command.
#
# 1. Download the executable for your machine from the releases page and put it next to this file:
#    steamgg-dev-updates-linux-x64 or steamgg-dev-updates-macos-arm64 (chmod +x it).
# 2. Copy dev-update.env.example to dev-update.env and fill it in. Keep dev-update.env out of
#    version control: it holds the webhook URL.
# 3. Call this file at the end of a successful build, in the folder of your project's workspace.
#
# Without --changes, the tool reads git, Perforce or Plastic from the current folder.
# To send a list you wrote yourself instead:  ... --changes changes.txt

here=$(cd "$(dirname "$0")" && pwd)
exe=$(ls "$here"/steamgg-dev-updates-* 2>/dev/null | head -n 1)
[ -x "$exe" ] && "$exe" --env-file "$here/dev-update.env"

# The tool never fails the build; this keeps it that way even if the file is missing.
exit 0
