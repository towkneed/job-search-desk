#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
umask 077

mode=${1-cpu}
case "$mode" in
  files|cpu|gpu) ;;
  *) echo 'Use bash setup.sh [files|cpu|gpu] [--deps-only]' >&2; exit 2 ;;
esac
if (( $# > 2 )) || { (( $# == 2 )) && [[ $2 != --deps-only ]]; }; then
  echo 'Use bash setup.sh [files|cpu|gpu] [--deps-only]' >&2
  exit 2
fi
if (( EUID == 0 )); then
  echo 'Run setup as your own desktop user.' >&2
  exit 1
fi
if ! python3 -c 'import sys, tkinter, venv; sys.exit(sys.version_info < (3, 11))' ||
   ! command -v xdg-mime >/dev/null || ! command -v xdg-open >/dev/null; then
  echo "Need Python 3.11+ with Tk, venv and xdg-utils. On Ubuntu run bash install-dependencies.sh $mode --ubuntu from the repository root." >&2
  exit 1
fi
if [[ $mode != files ]] && { ! command -v parec >/dev/null || ! command -v pactl >/dev/null; }; then
  echo 'Install pulseaudio-utils before setting up speech.' >&2
  exit 1
fi

python3 -m venv .venv
py=.venv/bin/python
if [[ $mode == files ]]; then
  "$py" -m pip install -r requirements-files.txt
else
  "$py" -m pip install -r requirements.txt
  "$py" fetch.py tiny.en
fi
if [[ $mode == gpu ]]; then
  if command -v nvidia-smi >/dev/null && nvidia-smi -L; then
    if "$py" -m pip install nvidia-cublas-cu12 'nvidia-cudnn-cu12==9.*' nvidia-cuda-runtime-cu12 && "$py" fetch.py small.en; then
      echo 'GPU packages ready. Verify them with bash check.sh before your first interview.'
    else
      echo 'GPU setup incomplete. Select CPU mode or retry bash setup.sh gpu.' >&2
    fi
  else
    echo 'NVIDIA driver unavailable. Installed CPU mode only.' >&2
  fi
fi
if [[ ${2-} == --deps-only ]]; then
  "$py" -m pip check
  "$py" -m unittest -q test_notes test_desk test_documents
else
  bash install.sh
fi
