#!/bin/sh
# Builds Docsmith.app for Apple silicon Macs and zips it. Run on a Mac with Xcode 26 or later
# (GitHub does this on every change; see .github/workflows/mac.yml).
set -e
cd "$(dirname "$0")/.."
V="$(cat mac/version.txt)"
APP=out/Docsmith.app
rm -rf out
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"

xcodebuild -version || true
swiftc --version

swiftc -O -swift-version 5 -target arm64-apple-macos13.0 mac/main.swift \
  -o "$APP/Contents/MacOS/Docsmith" \
  -framework Cocoa -framework WebKit \
  -Xlinker -weak_framework -Xlinker FoundationModels

sed "s/@V@/$V/g" mac/Info.plist > "$APP/Contents/Info.plist"
cp -R web "$APP/Contents/Resources/web"

I=out/AppIcon.iconset
mkdir "$I"
for s in 16 32 128 256 512; do
  sips -z $s $s mac/icon-1024.png --out "$I/icon_${s}x${s}.png" >/dev/null
  d=$((s * 2))
  sips -z $d $d mac/icon-1024.png --out "$I/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$I" -o "$APP/Contents/Resources/AppIcon.icns"
rm -rf "$I"

# No paid Apple developer account: the app is signed "ad hoc", which Apple silicon requires to run at all.
codesign --force --deep -s - "$APP"
codesign --verify --verbose "$APP"
(cd out && ditto -c -k --keepParent Docsmith.app Docsmith-mac.zip)
ls -la out
echo "BUILD OK 1.$V"
