#!/usr/bin/env bash
set -euo pipefail

# Tabletop Hermit v2 — 1-Click Launcher (Bazzite Linux / Linux / macOS)
# Usage:
#   ./launch.sh            Build (if needed) and open the offline PWA in your browser
#   ./launch.sh --rebuild  Force a fresh production build before opening
#   ./launch.sh --dev      Start the live-reloading Vite development server

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "=========================================="
echo "   Tabletop Hermit v2 — Solo VTT Launcher "
echo "=========================================="

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo ""
  echo "Error: Node.js (v20+) and npm are required to launch Tabletop Hermit."
  echo "Install Node.js via your package manager, brew, or https://nodejs.org/"
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo ""
  echo "[1/2] Installing dependencies (first run only)..."
  npm install
fi

if [ "${1:-}" = "--dev" ]; then
  echo ""
  echo "Starting development server and opening browser..."
  exec npm run dev
fi

if [ ! -d "dist" ] || [ "${1:-}" = "--rebuild" ]; then
  echo ""
  echo "[2/2] Building offline PWA bundle..."
  npm run build
fi

echo ""
echo "Launching Tabletop Hermit v2..."
echo "Tip: Click the 'Install' icon in your browser address bar to install it as a permanent offline app!"
echo "Press Ctrl+C in this window to stop the local server."
echo ""
exec npm start
