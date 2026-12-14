#!/bin/bash
# Builds "Borafly.app" (Borafly in the menu bar) and installs it in ~/Applications.
# Run from anywhere:  ./macos/scripts/build-app.sh
set -euo pipefail
cd "$(dirname "$0")/.."
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
mkdir -p .build && xattr -w 'com.apple.fileprovider.ignore#P' 1 .build 2>/dev/null || true
swift build -c release --arch arm64 --arch x86_64
BIN=.build/apple/Products/Release/BoraflyBar

STAGE=$(mktemp -d)
APP="$STAGE/Borafly.app"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$BIN" "$APP/Contents/MacOS/BoraflyBar"

# icon = the website's icon
TMP=$(mktemp -d)
mkdir "$TMP/AppIcon.iconset"
for s in 16 32 128 256 512; do
  sips -z $s $s ../public/icon-512.png --out "$TMP/AppIcon.iconset/icon_${s}x${s}.png" >/dev/null
  sips -z $((s*2)) $((s*2)) ../public/icon-512.png --out "$TMP/AppIcon.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$TMP/AppIcon.iconset" -o "$APP/Contents/Resources/AppIcon.icns"
rm -rf "$TMP"

cat > "$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Borafly</string>
  <key>CFBundleDisplayName</key><string>Borafly</string>
  <key>CFBundleIdentifier</key><string>io.github.jungcookgf.borafly.menubar</string>
  <key>CFBundleExecutable</key><string>BoraflyBar</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>LSUIElement</key><true/>
  <key>NSHighResolutionCapable</key><true/>
</dict>
</plist>
PLIST

xattr -cr "$APP"
if security find-identity -p codesigning 2>/dev/null | grep -q "Keypop Local Signing"; then
  codesign --force --deep --sign "Keypop Local Signing" "$APP"
else
  codesign --force --deep --sign - "$APP"
fi

pkill -x BoraflyBar 2>/dev/null || true
mkdir -p "$HOME/Applications"
rm -rf "$HOME/Applications/Borafly.app"
ditto "$APP" "$HOME/Applications/Borafly.app"

# a zip for GitHub Releases
mkdir -p build && xattr -w 'com.apple.fileprovider.ignore#P' 1 build 2>/dev/null || true
rm -f build/Borafly-Mac.zip
ditto -c -k --keepParent "$APP" build/Borafly-Mac.zip
rm -rf "$STAGE"
echo "Installed ~/Applications/Borafly.app (and macos/build/Borafly-Mac.zip)"
