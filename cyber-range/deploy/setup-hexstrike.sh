#!/usr/bin/env bash
# Avvia HexStrike AI nell'overlay isolato Docker (solo rete lab internal:true),
# verifica isolamento/salute e lo espone SOLO sul Tailscale privato (`tailscale serve`, MAI Funnel).
set -euo pipefail

RANGE_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "${RANGE_DIR}"

echo "[*] Build e avvio container HexStrike (overlay isolato)..."
sudo docker compose -f docker-compose.yml -f docker-compose.hexstrike.yml up -d --build hexstrike proxy-hexstrike

echo "[*] Attendo avvio di hexstrike_server.py su 127.0.0.1:8888..."
for i in $(seq 1 15); do
  if curl -fsS http://127.0.0.1:8888/health >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

echo "[*] Verifica /health locale:"
curl -s http://127.0.0.1:8888/health || true
echo ""

echo "[*] Verifica isolamento di rete (internal: true):"
if sudo docker exec breach-hexstrike curl -fsS --max-time 2 http://bersaglio >/dev/null 2>&1; then
  echo "  [OK] breach-hexstrike raggiunge bersaglio (DVWA)"
else
  echo "  [!] breach-hexstrike non raggiunge bersaglio — controlla breach-target"
fi

if sudo docker exec breach-hexstrike curl -fsS --max-time 2 https://1.1.1.1 >/dev/null 2>&1; then
  echo "  [ERRORE] breach-hexstrike raggiunge Internet! Ferma subito il container."
  exit 1
else
  echo "  [OK] breach-hexstrike isolato da Internet (internal: true)"
fi

if command -v tailscale >/dev/null 2>&1; then
  echo "[*] Espongo HexStrike SOLO sulla tailnet privata (tailscale serve, NON funnel)..."
  sudo tailscale serve --bg --https=8888 http://127.0.0.1:8888
  sudo tailscale serve status
else
  echo "[i] Tailscale non installato su questa VM: usa un tunnel SSH dal Mac:"
  echo "    ssh -N -L 8888:127.0.0.1:8888 -i ~/.ssh/breach_oracle ubuntu@<IP_VM>"
fi

echo ""
echo "[*] Configurazione MCP lato Mac (es. claude_desktop_config.json / Claude Code):"
echo '  "hexstrike-ai": {'
echo '    "command": "python3",'
echo '    "args": ["<PATH_LOCALE>/hexstrike_mcp.py", "--server", "https://<HOST_TAILSCALE>:8888"]'
echo '  }'
echo "  (Oppure --server http://127.0.0.1:8888 se usi il tunnel SSH.)"
