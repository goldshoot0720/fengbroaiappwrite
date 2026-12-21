#!/bin/sh
set -eu
cd "$(dirname "$0")"
app="bin/鋒兄AI Appwrite.app"
mkdir -p "$app/Contents/Resources" bin/AppIcon.iconset
dotnet publish Desktop.csproj -c Release -r osx-arm64 --self-contained true \
  -p:DebugType=None -o "$app/Contents/MacOS"
swiftc -O -emit-library -target arm64-apple-macos14.0 ../Apple/Site.swift Host.swift \
  -o "$app/Contents/MacOS/libFengbroWebKit.dylib"
cp Info.plist "$app/Contents/"
for size in 16 32 128 256 512; do
  sips -z "$size" "$size" ../Icon.png --out "bin/AppIcon.iconset/icon_${size}x${size}.png" >/dev/null
  pixels=$((size * 2))
  sips -z "$pixels" "$pixels" ../Icon.png --out "bin/AppIcon.iconset/icon_${size}x${size}@2x.png" >/dev/null
done
iconutil -c icns bin/AppIcon.iconset -o "$app/Contents/Resources/AppIcon.icns"
sh ../Apple/set-version.sh "$app/Contents/Info.plist"
codesign --force --deep --sign - "$app"
codesign --verify --strict --deep "$app"
