#!/usr/bin/env bash
# Renames the project everywhere. Usage: ./scripts/rename.sh "NewName"
# Replaces Promptonym / promptonym / PROMPTONYM in file contents and file names (except .git).
set -euo pipefail
cd "$(dirname "$0")/.."
NEW="${1:?usage: ./scripts/rename.sh NewName}"
LOWER=$(echo "$NEW" | tr '[:upper:]' '[:lower:]' | tr ' ' '-')
UPPER=$(echo "$NEW" | tr '[:lower:]' '[:upper:]' | tr ' ' '_')
FILES=$(grep -rlI --exclude-dir=.git --exclude-dir=dist -e Promptonym -e promptonym -e PROMPTONYM . || true)
for f in $FILES; do
  perl -pi -e "s/Promptonym/$NEW/g; s/promptonym/$LOWER/g; s/PROMPTONYM/$UPPER/g" "$f"
done
find . -path ./.git -prune -o -name '*promptonym*' -print | while read -r p; do
  mv "$p" "${p//promptonym/$LOWER}"
done
./scripts/build.sh
echo "Renamed to $NEW. Review with: git diff --stat"
