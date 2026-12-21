#!/bin/sh
set -eu
# Stamp the packaged copy before signing. Keep source plists unchanged.
plist=${1:?Missing packaged Info.plist}
build=${GITHUB_RUN_NUMBER:-1}
case "$build" in
  0*|*[!0-9]*) echo "Invalid build number" >&2; exit 1 ;;
esac
plutil -replace CFBundleShortVersionString -string "1.0.$build" "$plist"
plutil -replace CFBundleVersion -string "$build" "$plist"
