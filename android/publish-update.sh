#!/usr/bin/env bash
# Publie l'APK signé (android/dist/Orbit.apk) sur le site : public/update/Orbit.apk + version.json + history.json.
# Usage : ./publish-update.sh "Nouveauté 1|Nouveauté 2"   (lit versionCode/versionName dans app/build.gradle.kts)
# Les notes sont séparées par « | » ; chaque publication est ajoutée en tête de l'historique des mises à jour.
set -euo pipefail
cd "$(dirname "$0")"
code=$(grep -oP 'versionCode = \K\d+' app/build.gradle.kts)
name=$(grep -oP 'versionName = "\K[^"]+' app/build.gradle.kts)
mkdir -p ../public/update
cp dist/Orbit.apk ../public/update/Orbit.apk
NOTES="${1:-}" CODE="$code" NAME="$name" python3 - <<'PY'
import json, os, datetime
d = "../public/update/"
notes = [n.strip() for n in os.environ["NOTES"].split("|") if n.strip()]
code, name = int(os.environ["CODE"]), os.environ["NAME"]
json.dump({"versionCode": code, "versionName": name, "url": "/update/Orbit.apk", "notes": " · ".join(notes)}, open(d + "version.json", "w"), ensure_ascii=False, indent=2)
try: hist = json.load(open(d + "history.json"))
except Exception: hist = []
hist = [h for h in hist if h.get("versionCode") != code]
hist.insert(0, {"versionCode": code, "versionName": name, "date": datetime.date.today().isoformat(), "notes": notes})
json.dump(hist, open(d + "history.json", "w"), ensure_ascii=False, indent=2)
PY
echo "Publié : $name ($code)"
