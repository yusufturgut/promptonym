#!/usr/bin/env bash
# Copies the shared core into the extension and the web app, then zips the extension for the stores.
set -euo pipefail
cd "$(dirname "$0")/.."
for dir in extension/lib web/lib; do
  mkdir -p "$dir"
  cp core/promptonym-core.js core/i18n.js "$dir/"
done
mkdir -p dist
VERSION=$(grep '"version"' extension/manifest.json | head -1 | sed -E 's/.*"([0-9.]+)".*/\1/')
rm -f "dist/promptonym-extension-$VERSION.zip"
(cd extension && zip -qr "../dist/promptonym-extension-$VERSION.zip" . -x '.*')
echo "built dist/promptonym-extension-$VERSION.zip"
