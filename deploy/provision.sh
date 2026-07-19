#!/usr/bin/env bash
# Idempotent provisioning of an Ubuntu 24.04 VM for the Archaeotag app.
# Installs: Docker, Caddy, Bun, sets up Postgres in compose, app systemd unit, Caddyfile.
# Re-run safe.
set -euo pipefail

APP_USER="${APP_USER:-$(id -un)}"
APP_DIR=/srv/archaeotag
DOMAIN="${DOMAIN:-archaeotag.aiscr.cz}"

log() { echo -e "\n\033[1;36m== $* ==\033[0m"; }

log "1/8  apt update + base packages"
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y \
  ca-certificates curl gnupg lsb-release apt-transport-https \
  postgresql-client unzip python3 python3-pip python3-venv

log "2/8  Docker"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$APP_USER"
fi
sudo systemctl enable --now docker

log "3/8  Caddy"
if ! command -v caddy >/dev/null; then
  sudo apt-get install -y debian-keyring debian-archive-keyring
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | \
    sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | \
    sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  sudo apt-get update -y
  sudo apt-get install -y caddy
fi
sudo systemctl enable --now caddy

log "4/8  Node 22 + Bun"
if ! command -v node >/dev/null || [ "$(node -v | sed 's/v//;s/\..*//')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
if ! command -v bun >/dev/null && [ ! -x "$HOME/.bun/bin/bun" ]; then
  curl -fsSL https://bun.sh/install | bash
fi
export PATH="$HOME/.bun/bin:$PATH"

log "5/8  App directory"
sudo mkdir -p "$APP_DIR"
sudo chown -R "$APP_USER":"$APP_USER" "$APP_DIR"

log "6/8  Postgres via docker compose"
cd "$APP_DIR"
# Load the DB password from .env (place it BEFORE provisioning — see notes at the end).
# Falls back to the dev default baked into compose.yaml if .env is absent.
if [ -f "$APP_DIR/.env" ]; then
  set -a; . "$APP_DIR/.env"; set +a
fi
DB_PASSWORD="${POSTGRES_PASSWORD:-mysecretpassword}"
if [ -f compose.yaml ]; then
  # Pass the password through to compose so the container is created with the real secret,
  # not the weak dev default.
  POSTGRES_PASSWORD="$DB_PASSWORD" sudo -E docker compose up -d
fi

log "7/8  Wait for Postgres to accept connections"
until PGPASSWORD="$DB_PASSWORD" psql -h localhost -p 5437 -U root -d local -c 'SELECT 1' >/dev/null 2>&1; do
  sleep 1
done
echo "Postgres ready."

log "8/8  Caddyfile + systemd"
sudo cp "$APP_DIR/deploy/Caddyfile" /etc/caddy/Caddyfile
sudo cp "$APP_DIR/deploy/archaeotag.service" /etc/systemd/system/archaeotag.service
sudo systemctl daemon-reload
sudo systemctl reload caddy

echo
echo "Provision done. Next:"
echo "  - Ensure $APP_DIR/.env exists (POSTGRES_PASSWORD must match the DATABASE_URL password)"
echo "  - bun install + bun run build (in $APP_DIR)"
echo "  - Restore database (psql)"
echo "  - systemctl enable --now archaeotag"
