#!/usr/bin/env bash
source "$(dirname -- "$0")/runtime.sh" || exit 1
exec "$py" app.py
