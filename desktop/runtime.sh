set -euo pipefail
cd -- "$(dirname -- "$0")"
umask 077
ulimit -c 0
export HF_HUB_OFFLINE=1 HF_HUB_DISABLE_TELEMETRY=1 TOKENIZERS_PARALLELISM=false
envdir="$PWD/.venv"
py="$envdir/bin/python"
if [ ! -x "$py" ]; then echo 'Run bash setup.sh first.'; exit 1; fi
for lib in "$envdir"/lib/python*/site-packages/nvidia/*/lib; do
  if [ -d "$lib" ]; then export LD_LIBRARY_PATH="$lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"; fi
done
