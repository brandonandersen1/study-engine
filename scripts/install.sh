#!/usr/bin/env bash
# COE Forge installer for macOS and Linux.
# Installs Node 22 (through nvm, no admin rights needed) if needed, downloads or updates the app,
# installs its packages, and starts it in your browser. Safe to run again: it updates and restarts.
#
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/brandonandersen1/study-engine/main/scripts/install.sh | bash
#
# Options (environment variables):
#   COE_DIR=~/dev/study-engine   where to put the app
#   COE_NO_START=1               install or update only, do not start the app
set -euo pipefail

REPO_URL="${COE_REPO_URL:-https://github.com/brandonandersen1/study-engine.git}"
COE_DIR="${COE_DIR:-$HOME/dev/study-engine}"
NODE_MAJOR=22
NVM_VERSION="v0.40.1"
APP_URL="http://localhost:5173"

say()  { printf '\n\033[1;32m==>\033[0m %s\n' "$*"; }
warn() { printf '\n\033[1;33mWarning:\033[0m %s\n' "$*"; }
die()  { printf '\n\033[1;31mError:\033[0m %s\n' "$*" >&2; exit 1; }

OS="$(uname -s)"
case "$OS" in
  Darwin|Linux) ;;
  *) die "This installer supports macOS and Linux. On Windows, use WSL." ;;
esac

# 1. git
say "Checking for git"
if ! command -v git >/dev/null 2>&1 || { [ "$OS" = "Darwin" ] && ! xcode-select -p >/dev/null 2>&1; }; then
  if [ "$OS" = "Darwin" ]; then
    xcode-select --install >/dev/null 2>&1 || true
    die "Apple's command line tools (which include git) are being installed. Finish that popup, then run this command again."
  fi
  die "git is not installed. Install it with your package manager (for example: sudo apt install git), then run this again."
fi
echo "git $(git --version | awk '{print $3}')"

# 2. Node 22 or newer
node_major() { node -v 2>/dev/null | sed -E 's/^v([0-9]+).*/\1/'; }
load_nvm() {
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  # shellcheck disable=SC1091
  if [ -s "$NVM_DIR/nvm.sh" ]; then
    set +u
    . "$NVM_DIR/nvm.sh" || true   # returns non-zero when no Node is installed yet
    set -u
  fi
  return 0
}

say "Checking for Node $NODE_MAJOR or newer"
load_nvm
if command -v node >/dev/null 2>&1 && [ "$(node_major)" -ge "$NODE_MAJOR" ]; then
  echo "Using Node $(node -v)"
else
  if ! command -v nvm >/dev/null 2>&1; then
    say "Installing nvm (Node version manager) into your home folder"
    curl -fsSL "https://raw.githubusercontent.com/nvm-sh/nvm/${NVM_VERSION}/install.sh" | bash
    load_nvm
    command -v nvm >/dev/null 2>&1 || die "nvm did not install. If your company blocks it, install Node $NODE_MAJOR from https://nodejs.org and run this again."
  fi
  # Make sure new Terminal windows can find nvm (fresh accounts may have no shell profile yet).
  PROFILE_FILE="$HOME/.bashrc"
  case "${SHELL:-}" in */zsh) PROFILE_FILE="$HOME/.zshrc" ;; esac
  [ "$OS" = "Darwin" ] && [ -z "${SHELL:-}" ] && PROFILE_FILE="$HOME/.zshrc"
  if ! grep -qs 'NVM_DIR' "$HOME/.zshrc" "$HOME/.bashrc" "$HOME/.bash_profile" "$HOME/.profile"; then
    printf '\n# nvm (added by the COE Forge installer)\nexport NVM_DIR="$HOME/.nvm"\n[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"\n' >> "$PROFILE_FILE"
    echo "Added nvm to $PROFILE_FILE"
  fi
  say "Installing Node $NODE_MAJOR"
  set +u
  nvm install "$NODE_MAJOR" || die "Could not download Node $NODE_MAJOR (a company proxy may block nodejs.org). Install Node $NODE_MAJOR from https://nodejs.org or ask IT, then run this again."
  nvm alias default "$NODE_MAJOR" >/dev/null
  nvm use "$NODE_MAJOR" >/dev/null
  set -u
  echo "Using Node $(node -v)"
fi

# 3. Download or update the app
case "$COE_DIR" in
  "$HOME/Documents"*|"$HOME/Desktop"*|"$HOME/Library/Mobile Documents"*)
    warn "$COE_DIR may be synced by iCloud, which makes installs very slow. Consider COE_DIR=~/dev/study-engine." ;;
esac

if [ -d "$COE_DIR/.git" ]; then
  say "Updating the app in $COE_DIR"
  cd "$COE_DIR"
  if [ -n "$(git status --porcelain)" ]; then
    warn "You have local changes in $COE_DIR, so the update was skipped. Your current copy will be used."
  else
    git pull --ff-only || warn "Could not update (no network or the branch moved). Using your current copy."
  fi
elif [ -e "$COE_DIR" ] && [ -n "$(ls -A "$COE_DIR" 2>/dev/null)" ]; then
  die "$COE_DIR already exists and is not a COE Forge download. Move it, or run with COE_DIR set to another folder."
else
  say "Downloading the app to $COE_DIR"
  mkdir -p "$(dirname "$COE_DIR")"
  git clone --depth 1 "$REPO_URL" "$COE_DIR"
  cd "$COE_DIR"
fi

# 4. Install packages
say "Installing packages (this can take a minute the first time)"
if [ -f package-lock.json ]; then
  npm ci --no-audit --no-fund || npm install --no-audit --no-fund
else
  npm install --no-audit --no-fund
fi

say "COE Forge is installed in $COE_DIR"
echo "To start it later:   cd \"$COE_DIR\" && npm run dev"
echo "To update it later:  run this same install command again"

if [ "${COE_NO_START:-0}" = "1" ]; then
  exit 0
fi

# 5. Start the app and open the browser
say "Starting COE Forge at $APP_URL (press Ctrl+C to stop)"
(
  for _ in $(seq 1 30); do
    if curl -fs "$APP_URL" >/dev/null 2>&1; then
      if [ "$OS" = "Darwin" ]; then open "$APP_URL"; elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$APP_URL" >/dev/null 2>&1; fi
      break
    fi
    sleep 1
  done
) &
exec npm run dev < /dev/null
