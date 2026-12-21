#!/bin/sh
set -eu
cd "$(dirname "$0")"
app="bin/FengbroAppwrite.app"
mkdir -p "$app"
xcrun --sdk iphonesimulator swiftc -O -parse-as-library -target arm64-apple-ios15.0-simulator \
  -sdk "$(xcrun --sdk iphonesimulator --show-sdk-path)" ../Apple/Site.swift App.swift \
  -o "$app/FengbroAppwrite"
cp Info.plist ../Icon.png "$app/"
sh ../Apple/set-version.sh "$app/Info.plist"
codesign --force --sign - "$app"
ditto -c -k --keepParent "$app" ../FengbroAppwrite-iOS-simulator-arm64.zip
