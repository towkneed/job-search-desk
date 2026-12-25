#!/usr/bin/env bash
source "$(dirname -- "$0")/runtime.sh" || exit 1
"$py" -m unittest -v test_notes test_desk test_documents
"$py" - <<'PY'
from engine import sources
try:
    print("Available sources (no capture):", *sources(), sep="\n")
except Exception as e:
    print("Could not enumerate audio. Run inside the signed-in desktop session.", e)
PY
"$py" check_model.py cpu
if [ -f "$HOME/.local/share/job-search-desk/interview-notes/models/small.en/model.bin" ]; then
  "$py" check_model.py gpu || { echo 'GPU probe failed. Select CPU mode.'; exit 1; }
fi
