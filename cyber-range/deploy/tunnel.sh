#!/usr/bin/env bash
# Pubblica il terminale Kali (localhost:7681) su un indirizzo HTTPS Cloudflare,
# senza aprire porte sulla VM. Resta attivo in una sessione tmux finché la VM è accesa.
set -euo pipefail

if ! command -v cloudflared >/dev/null 2>&1; then
  echo "[*] Installo cloudflared..."
  ARCH="$(dpkg --print-architecture 2>/dev/null || echo amd64)"
  curl -fsSL -o /tmp/cloudflared.deb "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${ARCH}.deb"
  sudo dpkg -i /tmp/cloudflared.deb
fi

echo "[*] Avvio il tunnel in una sessione tmux chiamata 'tunnel'."
echo "    L'indirizzo https://....trycloudflare.com comparirà qui sotto."
echo "    Stacca con Ctrl-b poi d; riattacca con: tmux attach -t tunnel"
echo
tmux kill-session -t tunnel 2>/dev/null || true
tmux new -s tunnel "cloudflared tunnel --url http://localhost:7681"
