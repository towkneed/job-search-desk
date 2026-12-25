#!/usr/bin/env bash
# Run from any directory. Install into the checkout as the current user.
set -euo pipefail

usage() {
  cat <<'HELP'
Usage: bash install-dependencies.sh [web|files|cpu|gpu] [--ubuntu]
  web    Install the dashboard and verify the local build tools (default).
  files  Also install Interview Notes for document history and ID sync.
  cpu    Also install Interview Notes with the English CPU speech model.
  gpu    Also request NVIDIA libraries and the GPU model, with CPU fallback.

Use Node.js 24 or Node.js 22.22.1+ on the 22.x line, with npm. Desktop modes require Ubuntu desktop tools.
Add --ubuntu after a desktop mode to install its system packages with sudo.
Desktop registration remains a separate step. No server or recording starts.
HELP
}

die() {
  printf '%s\n' "$*" >&2
  exit 1
}

mode=${1-web}
case "$mode" in
  -h|--help) usage; exit 0 ;;
  web|files|cpu|gpu) ;;
  *) usage >&2; exit 2 ;;
esac
if (( $# > 2 )) || { (( $# == 2 )) && [[ $2 != --ubuntu || $mode == web ]]; }; then
  usage >&2
  exit 2
fi

(( EUID != 0 )) || die 'Run this script as your own user. Only the optional Ubuntu package step uses sudo.'
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
[[ -f web/package.json && -f web/package-lock.json ]] || die 'Use a complete Job Search Desk checkout with its npm lockfile.'
command -v node >/dev/null && command -v npm >/dev/null ||
  die 'Install Node.js 24 with npm from https://nodejs.org/en/download and reopen your terminal.'
node -e '
  const [major, minor, patch] = process.versions.node.split(".").map(Number);
  const supported22 = major === 22 && (minor > 22 || (minor === 22 && patch >= 1));
  process.exit(major >= 24 || supported22 ? 0 : 1);
' || die "Found $(node --version). Use Node.js 24 or update Node.js 22 to at least 22.22.1."

if [[ ${2-} == --ubuntu ]]; then
  grep -Eq '^ID="?ubuntu"?$' /etc/os-release || die 'Use --ubuntu only on Ubuntu.'
  packages=(python3 python3-venv python3-tk xdg-utils desktop-file-utils)
  if [[ $mode != files ]]; then
    packages+=(pulseaudio-utils)
  fi
  sudo apt-get update
  sudo apt-get install --no-remove --no-install-recommends "${packages[@]}"
fi

(
  cd web
  echo 'Installing locked dashboard dependencies including TypeScript…'
  # The server builds at launch, even when the caller normally omits dev tools.
  npm ci --include=dev --include=optional --bin-links=true
  for tool in tsc vite tsx; do
    [[ -x node_modules/.bin/$tool ]] || die "Missing local $tool. Check npm output and filesystem permissions."
  done
  ./node_modules/.bin/tsc --version
  npm run build
)

if [[ $mode != web ]]; then
  bash desktop/setup.sh "$mode" --deps-only
  echo 'To register Interview Notes for your account, run bash desktop/install.sh from the repository root.'
fi
echo 'Dashboard ready. From the repository root, run npm --prefix web run demo or npm --prefix web start.'
