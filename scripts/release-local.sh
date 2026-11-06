#!/usr/bin/env bash
# Publishes an HLSG release from this machine, without GitLab CI minutes: builds the universal Android APK and the Wear OS
# APK (signed with the same debug key as every earlier APK, so phones update in place), uploads them with SHA256SUMS.txt
# to the GitLab generic package registry, creates the GitLab Release and the GitHub release (caodungVNA/HLSG).
# Write docs/release-notes/vX.Y.Z.md, bump the versions, commit, push and tag vX.Y.Z (git push origin vX.Y.Z) first.
#
# usage: bash scripts/release-local.sh vX.Y.Z
set -euo pipefail

V=${1:?usage: release-local.sh vX.Y.Z}
ROOT=$(cd "$(dirname "$0")/.." && pwd)
API_URL=${API_URL:-https://incident404.com}
FLUTTER=${FLUTTER:-C:/Users/cd72/flutter/bin/flutter.bat}
GLAB=${GLAB:-C:/Users/cd72/AppData/Local/Programs/glab/glab.exe}
GH=${GH:-C:/Users/cd72/AppData/Local/copilot-desktop-gh-2.96.0/gh.exe}
JBR=${JAVA_HOME_WEAR:-C:/Program Files/Android/Android Studio/jbr}
PROJECT=${GITLAB_PROJECT:-87913242}
GITHUB_REPO=${GITHUB_REPO:-caodungVNA/HLSG}
NOTES="$ROOT/docs/release-notes/$V.md"
OUT="$ROOT/release/$V/apk"

cd "$ROOT"
[ -f "$NOTES" ] || { echo "missing $NOTES" >&2; exit 1; }
[ "$(git rev-parse "$V^{commit}" 2>/dev/null)" = "$(git rev-parse HEAD)" ] || { echo "tag $V must point at HEAD" >&2; exit 1; }
git ls-remote --exit-code --tags origin "refs/tags/$V" >/dev/null || { echo "push the tag first: git push origin $V" >&2; exit 1; }
mkdir -p "$OUT"

echo "== Android APK"
(cd app && "$FLUTTER" build apk --release --obfuscate --split-debug-info=build/symbols --dart-define=API_URL="$API_URL" \
  --android-project-arg=sideload=true >/dev/null)
cp app/build/app/outputs/flutter-apk/app-release.apk "$OUT/HLSG-android-universal.apk"

echo "== Wear OS APK"
(cd wear && JAVA_HOME="$JBR" ./gradlew -q :app:assembleRelease -PapiUrl="$API_URL" -Psideload=true)
cp wear/app/build/outputs/apk/release/app-release.apk "$OUT/HLSG-wearos.apk"

(cd "$OUT" && sha256sum HLSG-android-universal.apk HLSG-wearos.apk > SHA256SUMS.txt && cat SHA256SUMS.txt)

echo "== GitLab release"
PKG="projects/$PROJECT/packages/generic/trackerrt/$V"
for f in HLSG-android-universal.apk HLSG-wearos.apk SHA256SUMS.txt; do
  "$GLAB" api --method PUT "$PKG/$f" --input "$OUT/$f" -H 'Content-Type: application/octet-stream' >/dev/null
done
BASE="https://gitlab.com/api/v4/$PKG"
"$GLAB" release create "$V" --repo cttdung2620/TrackerRT --name "HLSG ${V#v}" --notes-file "$NOTES" \
  --assets-links "[{\"name\":\"HLSG-android-universal.apk\",\"url\":\"$BASE/HLSG-android-universal.apk\",\"link_type\":\"package\"},{\"name\":\"HLSG-wearos.apk\",\"url\":\"$BASE/HLSG-wearos.apk\",\"link_type\":\"package\"},{\"name\":\"SHA256SUMS.txt\",\"url\":\"$BASE/SHA256SUMS.txt\",\"link_type\":\"other\"}]" >/dev/null
echo "https://gitlab.com/cttdung2620/TrackerRT/-/releases/$V"

echo "== GitHub release"
# gh publishes in its last step and removes the draft if that fails, so the whole call can run again
for try in 1 2 3 4; do
  "$GH" release create "$V" --repo "$GITHUB_REPO" --verify-tag --title "HLSG ${V#v}" --notes-file "$NOTES" \
    "$OUT/HLSG-android-universal.apk" "$OUT/HLSG-wearos.apk" "$OUT/SHA256SUMS.txt" >/dev/null && break
  [ "$try" != 4 ] || { echo "ERROR: the GitHub release of $V was not published" >&2; exit 1; }
  echo "GitHub release: try $try failed, trying again" >&2
  sleep 30
done
echo "https://github.com/$GITHUB_REPO/releases/tag/$V"
