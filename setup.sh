#!/usr/bin/env bash
# Optional extras for talk-back, which installs as a plugin (see README):
# checks what it needs and adds a `talk-back` command to ~/.bashrc.
# Safe to run again. --pull also downloads the two voice images (~10 GB).
set -euo pipefail

bashrc="$HOME/.bashrc"
missing=0

need() { # need <command> <what it is for>
  if command -v "$1" >/dev/null; then echo "  ✓ $1"; else echo "  ✗ $1: $2"; missing=1; fi
}

echo "Checking what talk-back needs:"
need claude "Claude Code, signed in"
need bun "runs the voice helper (https://bun.sh)"
need docker "runs Parakeet and Qwen3-TTS"
need pw-record "PipeWire, for the microphone"
need pw-play "PipeWire, for the speakers"
need pw-dump "PipeWire, for /talk-back mic"
if [ "$missing" = 1 ]; then echo "Install what's missing, then run this again."; exit 1; fi
if ! docker info --format '{{json .Runtimes}}' 2>/dev/null | grep -q nvidia; then
  echo "  ! Docker has no nvidia runtime: install the NVIDIA Container Toolkit, or the voice services won't start."
fi

# One marked block, replaced on every run so it never doubles up.
begin='# >>> talk-back >>>'
end='# <<< talk-back <<<'
touch "$bashrc"
sed -i "/^$begin\$/,/^$end\$/d" "$bashrc"
cat >>"$bashrc" <<EOF
$begin
# Starts a spoken journal session in ~/Journal; your shell stays where it was.
alias talk-back='(cd ~/Journal && claude "/talk-back")'
$end
EOF
echo "  ✓ 'talk-back' command in ~/.bashrc (open a new terminal, or: source ~/.bashrc)"

if [ "${1:-}" = "--pull" ]; then
  echo "Downloading the voice images:"
  docker pull ghcr.io/achetronic/parakeet:0.12.0-cuda
  docker pull ghcr.io/serveurpersocom/qwentts.cpp:cuda13-2edb35f87b709a070b2d5379f77e5c52a1daa585
else
  echo "The first session downloads the voice images and the voice model; run with --pull to do it now."
fi

echo "Done. Type: talk-back"
