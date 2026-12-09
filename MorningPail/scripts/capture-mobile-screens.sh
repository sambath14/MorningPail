#!/usr/bin/env bash
set -euo pipefail

OUT_DIR="../test-artifacts/mobile"
mkdir -p "$OUT_DIR"

if ! command -v adb >/dev/null 2>&1; then
  echo "adb not found; skipping device screenshot capture."
  exit 0
fi

DEVICES=$(adb devices | awk 'NR>1 && $2=="device" {print $1}')
if [ -z "$DEVICES" ]; then
  echo "No Android emulator/device connected; skipping device screenshot capture."
  exit 0
fi

adb reverse tcp:8000 tcp:8000 || true
adb exec-out screencap -p > "$OUT_DIR/01-current-screen.png"
echo "Captured $OUT_DIR/01-current-screen.png"
