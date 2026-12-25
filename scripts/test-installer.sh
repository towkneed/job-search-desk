#!/usr/bin/env bash
# Check failure handling without changing a real checkout, system or npm cache.
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
temp=$(mktemp -d)
trap 'rm -rf -- "$temp"' EXIT
desk="$temp/sample desk"
mkdir -p "$desk/web" "$temp/bin"
cp install-dependencies.sh "$desk/"
cp web/package{,-lock}.json "$desk/web/"
export PATH="$temp/bin:$PATH"
cd "$temp"

expect_failure() {
  local status=$1 message=$2
  shift 2
  if bash "$desk/install-dependencies.sh" "$@" >output 2>&1; then
    echo "Unexpected success for $*" >&2
    exit 1
  else
    local actual=$?
    if [[ $actual != "$status" ]] || ! grep -Fq -- "$message" output; then
      cat output >&2
      echo "Expected exit $status and '$message', got $actual" >&2
      exit 1
    fi
  fi
}

cat >bin/npm <<'STUB'
#!/usr/bin/env bash
echo "$*" >> "$PWD/npm-calls"
if [[ -n ${STUB_NPM_RESULT:-} ]]; then echo "npm test failure" >&2; exit "$STUB_NPM_RESULT"; fi
STUB
chmod +x bin/npm
bash "$desk/install-dependencies.sh" --help | grep -Fq 'Usage:'
expect_failure 2 'Usage:' typo
expect_failure 2 'Usage:' web --ubuntu
expect_failure 2 'Usage:' files --invalid
expect_failure 2 'Usage:' cpu --ubuntu extra
cat >bin/node <<'STUB'
#!/usr/bin/env bash
if [[ $1 == --version ]]; then echo v20.0.0; exit 0; fi
exit 1
STUB
chmod +x bin/node
expect_failure 1 'Found v20.0.0'
[[ ! -f "$desk/web/npm-calls" ]]
rm bin/node
STUB_NPM_RESULT=17 expect_failure 17 'npm test failure' web
expect_failure 1 'Missing local tsc'
[[ $(wc -l < "$desk/web/npm-calls") -eq 2 ]]
grep -Fxq 'ci --include=dev --include=optional --bin-links=true' "$desk/web/npm-calls"
echo 'Installer argument, version, npm failure, path and missing compiler checks passed.'
