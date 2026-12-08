#!/usr/bin/env bash
# Sets up talk-back from this clone: checks what it needs, installs the
# plugin, makes ~/Journal and adds a `journal` command to ~/.bashrc.
# Safe to run again. --pull also downloads the two voice images (~10 GB).
set -euo pipefail

repo="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
bashrc="$HOME/.bashrc"
missing=0

need() { # need <command> <what it is for>
  if command -v "$1" >/dev/null; then echo "  ✓ $1"; else echo "  ✗ $1: $2"; missing=1; fi
}

echo "Checking what talk-back needs:"
need claude "Claude Code, signed in"
need bun "runs the voice helper (https://bun.sh)"
need docker "runs Parakeet and Kokoro"
need pw-record "PipeWire, for the microphone"
need pw-play "PipeWire, for the speakers"
need pw-dump "PipeWire, for /journal mic"
if [ "$missing" = 1 ]; then echo "Install what's missing, then run this again."; exit 1; fi
if ! docker info --format '{{json .Runtimes}}' 2>/dev/null | grep -q nvidia; then
  echo "  ! Docker has no nvidia runtime: install the NVIDIA Container Toolkit, or the voice services won't start."
fi

echo "Installing the plugin:"
(cd "$repo" && bun install --frozen-lockfile >/dev/null)
if ! claude plugin marketplace list 2>/dev/null | grep -q talk-back-local; then
  claude plugin marketplace add "$repo"
fi
if ! claude plugin list 2>/dev/null | grep -q 'talk-back@talk-back-local'; then
  claude plugin install talk-back@talk-back-local
fi
echo "  ✓ talk-back@talk-back-local"

mkdir -p "$HOME/Journal"
echo "  ✓ entries go to ~/Journal"

# One marked block, replaced on every run so it never doubles up.
begin='# >>> talk-back >>>'
end='# <<< talk-back <<<'
touch "$bashrc"
sed -i "/^$begin\$/,/^$end\$/d" "$bashrc"
cat >>"$bashrc" <<EOF
$begin
# Starts a spoken journal session in ~/Journal; your shell stays where it was.
alias journal='(cd ~/Journal && claude "/journal")'
$end
EOF
echo "  ✓ 'journal' command in ~/.bashrc (open a new terminal, or: source ~/.bashrc)"

if [ "${1:-}" = "--pull" ]; then
  echo "Downloading the voice images:"
  docker pull ghcr.io/achetronic/parakeet:0.12.0-cuda
  docker pull ghcr.io/remsky/kokoro-fastapi-gpu:latest
else
  echo "The first session downloads the voice images (~10 GB); run with --pull to do it now."
fi

echo "Done. Type: journal"
