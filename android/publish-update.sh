#!/usr/bin/env bash
# Publie l'APK signé (android/dist/Orbit.apk) sur le site : public/update/Orbit.apk + version.json.
# Usage : ./publish-update.sh "Notes de version"   (lit versionCode/versionName dans app/build.gradle.kts)
set -euo pipefail
cd "$(dirname "$0")"
code=$(grep -oP 'versionCode = \K\d+' app/build.gradle.kts)
name=$(grep -oP 'versionName = "\K[^"]+' app/build.gradle.kts)
mkdir -p ../public/update
cp dist/Orbit.apk ../public/update/Orbit.apk
printf '{\n  "versionCode": %s,\n  "versionName": "%s",\n  "url": "/update/Orbit.apk",\n  "notes": "%s"\n}\n' "$code" "$name" "${1:-}" > ../public/update/version.json
echo "Publié : $name ($code)"
