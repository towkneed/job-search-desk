#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
umask 077
mode="${1:-cpu}"
case "$mode" in gpu|cpu) ;; *) echo 'Use bash setup.sh [gpu|cpu]'; exit 1;; esac
if ! python3 -c 'import tkinter,venv' 2>/dev/null || ! command -v parec >/dev/null || ! command -v pactl >/dev/null; then
  echo 'Missing desktop prerequisites. Run sudo apt install python3-venv python3-tk pulseaudio-utils and retry.'
  exit 1
fi
python3 -m venv .venv
py=.venv/bin/python
"$py" -m pip install --upgrade pip
"$py" -m pip install -r requirements.txt
"$py" fetch.py tiny.en
"$py" -m unittest -v test_notes test_desk
chmod u+x launch.sh check.sh
if [ "$mode" = gpu ]; then
  if command -v nvidia-smi >/dev/null && nvidia-smi -L; then
    if "$py" -m pip install nvidia-cublas-cu12 'nvidia-cudnn-cu12==9.*' nvidia-cuda-runtime-cu12 && "$py" fetch.py small.en; then
      echo 'GPU packages ready. Verify them with bash check.sh before your first interview.'
    else
      echo 'GPU setup incomplete. Select CPU mode or retry bash setup.sh.'
    fi
  else
    echo 'NVIDIA driver unavailable. Installed CPU mode only.'
  fi
fi
bash install.sh
