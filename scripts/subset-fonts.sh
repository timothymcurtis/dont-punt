#!/bin/sh
# Trims DM Sans and DM Mono to the characters the README images use, as WOFF2 files in assets/fonts/.
# Needs Python 3. Installs fonttools into a throwaway virtualenv, not system-wide.
# Source fonts (from github.com/google/fonts, SIL OFL 1.1) go in .fonts-src/:
#   DMSans-Variable.ttf, DMMono-Regular.ttf
set -e
cd "$(dirname "$0")/.."
VENV="${TMPDIR:-/tmp}/dont-punt-fonttools"
[ -x "$VENV/bin/pyftsubset" ] || { python3 -m venv "$VENV" && "$VENV/bin/pip" install -q fonttools brotli; }
# Printable ASCII plus the few symbols the images use: middle dot, right arrow, single guillemet, curly quotes.
CHARS="U+0020-007E,U+00B7,U+2192,U+203A,U+2018,U+2019,U+201C,U+201D"
"$VENV/bin/pyftsubset" .fonts-src/DMSans-Variable.ttf --unicodes="$CHARS" --flavor=woff2 --layout-features='kern,liga' --output-file=assets/fonts/dm-sans.woff2
"$VENV/bin/pyftsubset" .fonts-src/DMMono-Regular.ttf --unicodes="$CHARS" --flavor=woff2 --layout-features='kern' --output-file=assets/fonts/dm-mono.woff2
ls -l assets/fonts/*.woff2
echo "Now run: node scripts/readme-art.mjs"
