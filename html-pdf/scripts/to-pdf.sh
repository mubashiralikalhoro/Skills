#!/usr/bin/env bash
# Usage: to-pdf.sh <file.html> [out.pdf]
# Prints the HTML to PDF with headless Chrome/Chromium. Page size comes from the HTML's @page rule.
set -euo pipefail
in="${1:?usage: to-pdf.sh <file.html> [out.pdf]}"
[ -f "$in" ] || { echo "not found: $in" >&2; exit 1; }
abs="$(cd "$(dirname "$in")" && pwd)/$(basename "$in")"
out="${2:-${abs%.*}.pdf}"

chrome="${CHROME:-}"
if [ -z "$chrome" ]; then
  for c in "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
           "/Applications/Chromium.app/Contents/MacOS/Chromium" \
           "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" \
           google-chrome google-chrome-stable chromium chromium-browser microsoft-edge; do
    if [ -x "$c" ] || command -v "$c" >/dev/null 2>&1; then chrome="$c"; break; fi
  done
fi
[ -n "$chrome" ] || { echo "No Chrome/Chromium/Edge found. Set CHROME=/path/to/browser." >&2; exit 1; }

# virtual-time-budget lets web fonts and images finish loading before printing.
"$chrome" --headless=new --disable-gpu --no-pdf-header-footer --virtual-time-budget=5000 \
  --print-to-pdf="$out" "file://$abs" 2>/dev/null
[ -s "$out" ] || { echo "PDF not written: $out" >&2; exit 1; }
echo "$out"
