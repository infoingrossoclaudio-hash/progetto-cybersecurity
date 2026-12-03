#!/usr/bin/env bash
# Prepara il laboratorio BREACH su una VM Linux (Ubuntu/Debian) e lo avvia.
# Uso:  curl -fsSL .../cyber-range/deploy/setup.sh | bash
set -euo pipefail

REPO="https://github.com/infoingrossoclaudio-hash/progetto-cybersecurity.git"
DIR="$HOME/progetto-cybersecurity"

echo "== BREACH — setup del laboratorio Kali =="

# 1. Docker
if ! command -v docker >/dev/null 2>&1; then
  echo "[*] Installo Docker..."
  curl -fsSL https://get.docker.com | sh
  sudo usermod -aG docker "$USER" || true
fi
DC="docker compose"
docker compose version >/dev/null 2>&1 || DC="sudo docker compose"

# 2. Progetto
if [ -d "$DIR/.git" ]; then
  echo "[*] Aggiorno il progetto..."
  git -C "$DIR" pull --ff-only || true
else
  echo "[*] Scarico il progetto..."
  git clone --depth 1 "$REPO" "$DIR"
fi
cd "$DIR/cyber-range"

# 3. Password del terminale
if [ ! -f .env ]; then
  PASS="$(LC_ALL=C tr -dc 'A-Za-z0-9' < /dev/urandom 2>/dev/null | head -c 14 || true)"
  [ -n "$PASS" ] || PASS="breach$$$RANDOM"
  printf 'TTYD_USER=studente\nTTYD_PASS=%s\n' "$PASS" > .env
  echo "[*] Password generata."
else
  echo "[*] Uso la password già presente in .env"
fi

# 4. Avvio
echo "[*] Costruisco e avvio (la prima volta dura qualche minuto)..."
sudo docker compose up -d --build

echo
echo "============================================================"
echo " Laboratorio avviato."
echo " Terminale (solo da questa VM):  http://localhost:7681"
echo " Utente:    $(grep TTYD_USER .env | cut -d= -f2)"
echo " Password:  $(grep TTYD_PASS .env | cut -d= -f2)"
echo
echo " Per il link HTTPS pubblico da dare alla prof:"
echo "   cd $DIR/cyber-range/deploy && ./tunnel.sh"
echo "============================================================"
