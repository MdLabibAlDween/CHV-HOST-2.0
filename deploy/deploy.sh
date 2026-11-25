#!/usr/bin/env bash
# CHV Host 2.0 auto-deploy
# Pulls the latest main from GitHub, builds a fresh release and switches PM2.
# The environment file is NEVER touched or committed: /etc/chvhost/web.env.
# Usage: ./deploy.sh [--force]
set -euo pipefail

APP_ROOT=/var/www/chvhost
REPO="$APP_ROOT/repo"
RELEASES="$APP_ROOT/releases"
CURRENT="$APP_ROOT/current"
SHARED="$APP_ROOT/shared"
ENV_FILE=/etc/chvhost/web.env
PM2_APP=chvhost
BRANCH=main
PORT=3000
LOG_TAG=chvhost-deploy

export GIT_SSH_COMMAND="ssh -i /root/.ssh/chv_repo_ed25519 -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new"
export NEXT_TELEMETRY_DISABLED=1

mkdir -p "$RELEASES" "$SHARED/data" /var/log/chvhost

log() { echo "[$(date '+%F %T')] [$LOG_TAG] $*"; }

# one deploy at a time
exec 9>/var/lock/chvhost-deploy.lock
flock -n 9 || { log "another deploy is running, skipping"; exit 0; }

[ -f "$ENV_FILE" ] || { log "ERROR: $ENV_FILE is missing"; exit 1; }

cd "$REPO"
git fetch --prune origin "$BRANCH"
SHA=$(git rev-parse "origin/$BRANCH")
DEPLOYED=$(cat "$APP_ROOT/.last_deployed" 2>/dev/null || true)
ATTEMPT=$(cat "$APP_ROOT/.last_attempt" 2>/dev/null || true)

if [ "${1:-}" != "--force" ]; then
  if [ "$SHA" = "$DEPLOYED" ]; then log "already deployed $SHA"; exit 0; fi
  if [ "$SHA" = "$ATTEMPT" ]; then log "commit $SHA already failed; waiting for a new push (use --force to retry)"; exit 0; fi
fi
echo "$SHA" > "$APP_ROOT/.last_attempt"

REL="$RELEASES/$SHA"
PREV=$(readlink -f "$CURRENT" 2>/dev/null || true)

log "deploying $SHA"
rm -rf "$REL"
mkdir -p "$REL"
git archive "$SHA" | tar -x -C "$REL"

# Persistent, writable data (admin content, leads, payment ledger) and env.
# Neither is part of git; both survive every deploy.
rm -rf "$REL/data"
ln -s "$SHARED/data" "$REL/data"
ln -sfn "$ENV_FILE" "$REL/.env.local"

cd "$REL"
log "installing dependencies"
npm ci --no-audit --no-fund --prefer-offline
log "building"
npm run build

# Switch atomically and restart.
ln -sfn "$REL" "$CURRENT"
pm2 delete "$PM2_APP" >/dev/null 2>&1 || true
cd "$CURRENT"
pm2 start npm --name "$PM2_APP" -- start
pm2 save >/dev/null 2>&1 || true

# Health check; roll back if the new release cannot serve /api/ping.
ok=0
for _ in $(seq 1 20); do
  if curl -fsS --max-time 3 "http://127.0.0.1:$PORT/api/ping" >/dev/null 2>&1; then ok=1; break; fi
  sleep 1
done

if [ "$ok" != "1" ]; then
  log "ERROR: new release did not answer on port $PORT"
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then
    log "rolling back to $PREV"
    ln -sfn "$PREV" "$CURRENT"
    pm2 delete "$PM2_APP" >/dev/null 2>&1 || true
    cd "$CURRENT"
    pm2 start npm --name "$PM2_APP" -- start
    pm2 save >/dev/null 2>&1 || true
  elif [ -d /root/CHV-HOST-WEBSITE ]; then
    log "rolling back to the previous site in /root/CHV-HOST-WEBSITE"
    cd /root/CHV-HOST-WEBSITE
    pm2 delete "$PM2_APP" >/dev/null 2>&1 || true
    pm2 start npm --name "$PM2_APP" -- start
    pm2 save >/dev/null 2>&1 || true
  fi
  exit 1
fi

echo "$SHA" > "$APP_ROOT/.last_deployed"
rm -f "$APP_ROOT/.last_attempt"
log "deployed $SHA successfully"

# Keep the last three releases.
cd "$RELEASES"
ls -1dt */ 2>/dev/null | tail -n +4 | xargs -r rm -rf
