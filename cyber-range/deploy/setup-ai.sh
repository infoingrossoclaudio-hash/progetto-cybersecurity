#!/usr/bin/env bash
# Installa Ollama + modello locale qwen2.5:3b (gratis sulla VM ARM64),
# avvia il servizio systemd breach-ai su 127.0.0.1:7685 (Ollama + bridge sicuro HexStrike)
# ed espone /api/ai su Tailscale Funnel.
set -euo pipefail

MODEL="${OLLAMA_MODEL:-qwen2.5:3b}"
THREADS="${OLLAMA_THREADS:-4}"
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"

if ! command -v ollama >/dev/null 2>&1; then
  echo "[*] Installo Ollama..."
  curl -fsSL https://ollama.com/install.sh | sh
fi

sudo systemctl enable --now ollama

echo "[*] Scarico il modello locale ${MODEL} (~1 GB, una sola volta)..."
ollama pull "${MODEL}"

echo "[*] Configuro servizio systemd breach-ai (porta 127.0.0.1:7685)..."
sudo tee /etc/systemd/system/breach-ai.service >/dev/null <<EOF
[Unit]
Description=BREACH Local LLM Strategist (Ollama Bridge)
After=network.target ollama.service
Wants=ollama.service

[Service]
Type=simple
User=${USER}
Environment=OLLAMA_MODEL=${MODEL}
Environment=OLLAMA_THREADS=${THREADS}
Environment=AI_PORT=7685
Environment=TTYD_PASS=breach
Environment=HEXSTRIKE_URL=http://127.0.0.1:8888
ExecStart=/usr/bin/python3 ${REPO_DIR}/ai_advisor.py
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable breach-ai.service
sudo systemctl restart breach-ai.service
sleep 1

echo "[*] Espongo /api/ai su Tailscale Funnel..."
sudo tailscale funnel --bg --set-path=/api/ai 7685

echo "[*] Verifica stato:"
curl -s http://127.0.0.1:7685 && echo ""
sudo tailscale funnel status
