#!/usr/bin/env bash
set -euo pipefail
if [[ $EUID == 0 ]]; then echo 'Please run as your own desktop user.'; exit 1; fi
source "$(dirname -- "$0")/runtime.sh"
"$py" -c 'import numpy, tkinter'
command -v xdg-open >/dev/null && command -v xdg-mime >/dev/null || { echo 'Install xdg-utils first.'; exit 1; }
chmod u+x launch.sh check.sh
"$py" -m unittest -q test_notes test_desk test_documents
"$py" register.py
echo 'Choose Interview Notes (Job Desk) from Applications or run bash launch.sh.'
