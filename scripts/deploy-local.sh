#!/usr/bin/env bash
# Deploys incident404.com from this machine, without GitLab CI minutes: builds the server, the web app and (when the app
# changed, or with --app) the Flutter web page /app/, commits them on top of the `deploy` branch (the prebuilt bundle Vibe
# Host runs) and asks Vibe Host to redeploy. The road data (server/graph-seed) is kept from the previous bundle; it is
# rebuilt by the monthly CI schedule (or a manual pipeline with SEED=1), or on this machine and passed with --seed
# (see docs/BUILD.md).
#
# usage: bash scripts/deploy-local.sh [--app] [--no-redeploy] [--seed DIR]
# needs: node, git push access to origin; Flutter at $FLUTTER (default C:/Users/cd72/flutter/bin/flutter.bat) for --app;
#        the Vibe Host agent token in $VIBEHOST_TOKEN or the file $VIBEHOST_TOKEN_FILE (never printed)
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
API_URL=${API_URL:-https://incident404.com}
FLUTTER=${FLUTTER:-C:/Users/cd72/flutter/bin/flutter.bat}
WT=${DEPLOY_WT:-$HOME/TrackerRT-deploy}
VIBEHOST_PROJECT=${VIBEHOST_PROJECT:-cmvghuplz04eh0i5fewixinnq}
VIBEHOST_TOKEN_FILE=${VIBEHOST_TOKEN_FILE:-$HOME/TrackerRT-keys/vibehost.token}
APP=0
REDEPLOY=1
SEED_DIR=
while [ $# -gt 0 ]; do
  case "$1" in
    --app) APP=1 ;;
    --no-redeploy) REDEPLOY=0 ;;
    --seed) shift; SEED_DIR=${1:-} ;;
    *) echo "unknown option $1" >&2; exit 2 ;;
  esac
  shift
done
if [ -n "$SEED_DIR" ]; then
  # a whole seed or nothing: the server would quietly fall back to Overpass for what is missing
  for f in SEED.json places.json.gz streets.json.gz restrictions.json.gz; do
    [ -s "$SEED_DIR/$f" ] || { echo "--seed: $SEED_DIR has no $f" >&2; exit 2; }
  done
fi

cd "$ROOT"
[ -z "$(git status --porcelain -- server web app deploy)" ] || { echo "commit server/, web/, app/ and deploy/ first" >&2; exit 1; }
SHA=$(git rev-parse HEAD)
REMOTE=$(git remote get-url origin)

# the previous bundle, kept as a shallow working copy outside the repo (only the changes are pushed, not 135 MB)
if [ -d "$WT/.git" ]; then
  git -C "$WT" fetch -q --depth 1 origin deploy
  git -C "$WT" reset -q --hard FETCH_HEAD
else
  git clone -q --depth 1 --branch deploy "$REMOTE" "$WT"
fi
# commit the built files byte for byte (no line-ending conversion on this Windows machine)
git -C "$WT" config core.autocrlf false
PREV=$(cat "$WT/BUILD_COMMIT" 2>/dev/null || true)
if [ "$APP" = 0 ] && [ -n "$PREV" ] && git cat-file -e "$PREV^{commit}" 2>/dev/null && ! git diff --quiet "$PREV" HEAD -- app; then APP=1; fi

echo "== server"
(cd server && npm install --no-audit --no-fund --loglevel=error && npx tsc --noEmit -p . && npm test >/dev/null && npm run -s build)
# production dependencies only (pure JavaScript: the same files run on the host's Linux)
PROD=$(mktemp -d)
cp server/package.json server/package-lock.json "$PROD/"
(cd "$PROD" && npm ci --omit=dev --no-audit --no-fund --loglevel=error)

echo "== web"
(cd web && npm install --no-audit --no-fund --loglevel=error && npm run -s build)

if [ "$APP" = 1 ]; then
  echo "== app (Flutter web, /app/)"
  # MSYS_NO_PATHCONV: Git Bash would turn --base-href /app/ into a Windows path
  (cd app && "$FLUTTER" pub get >/dev/null && "$FLUTTER" analyze >/dev/null && "$FLUTTER" test >/dev/null &&
    MSYS_NO_PATHCONV=1 "$FLUTTER" build web --release --base-href /app/ --pwa-strategy=none --dart-define=API_URL="$API_URL" >/dev/null)
fi

echo "== bundle"
rm -rf "$WT/server/dist" "$WT/server/node_modules" "$WT/web/dist"
mkdir -p "$WT/server" "$WT/web" "$WT/app/build"
cp -r server/dist server/package.json "$WT/server/"
cp -r "$PROD/node_modules" "$WT/server/node_modules"
cp -r web/dist "$WT/web/dist"
if [ "$APP" = 1 ]; then rm -rf "$WT/app/build/web" && cp -r app/build/web "$WT/app/build/web"; fi
if [ -n "$SEED_DIR" ]; then rm -rf "$WT/server/graph-seed" && cp -r "$SEED_DIR" "$WT/server/graph-seed"; fi
cp deploy/bundle/Dockerfile deploy/bundle/package.json deploy/bundle/README.md deploy/bundle/.dockerignore "$WT/"
rm -rf "$PROD"
for f in server/dist/index.js server/node_modules server/graph-seed/places.json.gz web/dist/index.html app/build/web/index.html; do
  [ -e "$WT/$f" ] || { echo "bundle is missing $f" >&2; exit 1; }
done
echo "$SHA" > "$WT/BUILD_COMMIT"
(cd "$WT" && git add -A -f && { git -c user.name="HLSG deploy" -c user.email="deploy@incident404.com" commit -q -m "Prebuilt bundle for ${SHA:0:8} (local)" || echo "bundle unchanged"; } && git push -q origin HEAD:deploy)
echo "deploy branch: $(git -C "$WT" rev-parse --short HEAD)"

[ "$REDEPLOY" = 1 ] || exit 0
TOKEN=${VIBEHOST_TOKEN:-$(cat "$VIBEHOST_TOKEN_FILE" 2>/dev/null || true)}
[ -n "$TOKEN" ] || { echo "no Vibe Host token: redeploy from the panel" >&2; exit 0; }
U=https://v2.tinhgon.xyz/api/agent/mcp
for i in 1 2 3 4 5 6; do
  R=$(curl -s -m 60 "$U" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
    -d "{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"tools/call\",\"params\":{\"name\":\"redeploy_project\",\"arguments\":{\"projectId\":\"$VIBEHOST_PROJECT\"}}}")
  echo "$R" | grep -q 'COOLDOWN\|IN_PROGRESS' || break
  sleep 30
done
echo "$R" | grep -o 'jobId[^,]*' | head -1 || { echo "redeploy not confirmed:"; echo "$R" | head -c 300; }
