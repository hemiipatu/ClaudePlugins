#!/usr/bin/env bash
# Validates the marketplace and every plugin, and runs each plugin's tests.
# Used by CI (.github/workflows/check-plugins.yml) and runnable locally:
#   bash scripts/check-plugins.sh            # every plugin
#   bash scripts/check-plugins.sh usage-bars # one plugin
#
# Needs: claude (Claude Code 2.1.332 or newer) and python3. No login needed.

set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

failures=()

group() { if [[ -n "${GITHUB_ACTIONS:-}" ]]; then echo "::group::$1"; else echo; echo "== $1"; fi; }
endgroup() { if [[ -n "${GITHUB_ACTIONS:-}" ]]; then echo "::endgroup::"; fi; }
fail() {
  failures+=("$1")
  if [[ -n "${GITHUB_ACTIONS:-}" ]]; then echo "::error title=check-plugins::$1"; else echo "✘ $1"; fi
}

# Runs `claude plugin validate`, failing on a non-zero exit or on any
# TypeScript error, which validate reports only as a warning.
validate() {
  local dir="$1" label="$2" out
  out="$(claude plugin validate "$dir" 2>&1)"
  local code=$?
  echo "$out"
  if [[ $code -ne 0 ]]; then
    fail "$label: validation failed"
  elif grep -q "error TS[0-9]" <<<"$out"; then
    fail "$label: type errors (see the validate output above)"
  fi
}

claude --version

# 1. The marketplace manifest.
group "marketplace"
validate . "marketplace"

# 2. marketplace.json lists exactly the folders in plugins/, each by its own name.
mismatch="$(python3 - <<'EOF'
import json, os
listed = {p["name"]: p["source"] for p in json.load(open(".claude-plugin/marketplace.json"))["plugins"]}
folders = {d for d in os.listdir("plugins") if os.path.isdir(os.path.join("plugins", d))}
for name in sorted(folders - set(listed)):
    print(f"plugins/{name} is not listed in marketplace.json")
for name, source in sorted(listed.items()):
    if source.rstrip("/") != f"./plugins/{name}":
        print(f"{name}: source is {source}, expected ./plugins/{name}")
    elif name not in folders:
        print(f"{name} is listed in marketplace.json but plugins/{name} does not exist")
    else:
        manifest = json.load(open(f"plugins/{name}/.claude-plugin/plugin.json"))
        if manifest.get("name") != name:
            print(f"plugins/{name}: plugin.json names it {manifest.get('name')!r}")
EOF
)"
if [[ -n "$mismatch" ]]; then
  while IFS= read -r line; do fail "$line"; done <<<"$mismatch"
else
  echo "✔ marketplace.json matches plugins/"
fi
endgroup

# 3. Each plugin: validate, then its tests.
if [[ $# -gt 0 ]]; then
  plugins=("$@")
else
  plugins=()
  for d in plugins/*/; do plugins+=("$(basename "$d")"); done
fi

for name in "${plugins[@]}"; do
  dir="plugins/$name"
  group "$name"
  if [[ ! -d "$dir" ]]; then
    fail "$name: no such plugin folder"
    endgroup
    continue
  fi
  validate "$dir" "$name"
  if compgen -G "$dir/**/*.test.ts" >/dev/null || compgen -G "$dir/hooks/*.test.ts*" >/dev/null; then
    if ! claude plugin test "$dir"; then
      fail "$name: tests failed"
    fi
  else
    echo "(no tests)"
  fi
  endgroup
done

echo
if [[ ${#failures[@]} -gt 0 ]]; then
  echo "✘ ${#failures[@]} problem(s):"
  printf '  - %s\n' "${failures[@]}"
  exit 1
fi
echo "✔ All checks passed (${#plugins[@]} plugin(s))"
