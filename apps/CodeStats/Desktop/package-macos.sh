#!/bin/sh
set -eu
cd "$(dirname "$0")"
app="bin/鋒兄程式碼統計.app"
mkdir -p "$app/Contents/Resources" bin/Stats.iconset
dotnet publish Desktop.csproj -c Release -r osx-arm64 --self-contained true \
  -p:DebugType=None -o "$app/Contents/MacOS"
cp Info.plist "$app/Contents/"
swift Icon.swift bin/Stats.iconset
iconutil -c icns bin/Stats.iconset -o "$app/Contents/Resources/Stats.icns"
codesign --force --deep --sign - "$app"
codesign --verify --strict --deep "$app"
