#!/bin/sh
# Created by AA-137. Modified by AA-142. Run once per approved live build from the project root.
set -eu
umask 077
: "${CLOUDFLARE_ACCOUNT_ID:?Choose the account containing the production Worker}"
node -e 'if (!/^[0-9a-f]{32}$/.test(process.env.CLOUDFLARE_ACCOUNT_ID) || !/^[0-9a-f]{7,40}$/.test(process.argv[1])) process.exit(1)' "$1"
test -f "releases/verified/$1/candidate.json"
units="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
mkdir -p "$units"
node="$(command -v node)"
cat > "$units/abyss-aglow-monitor.service" <<UNIT
[Unit]
Description=Abyss Aglow availability and storage
[Service]
Type=oneshot
WorkingDirectory=$PWD
Environment="PATH=$(dirname "$node"):/usr/local/bin:/usr/bin:/bin"
Environment="CLOUDFLARE_ACCOUNT_ID=$CLOUDFLARE_ACCOUNT_ID" "WRANGLER_SEND_METRICS=false" "DISPLAY=${DISPLAY:-}"
ExecStart="$node" --import tsx tools/monitor.ts production $1
UMask=0077
StandardOutput=null
TimeoutStartSec=90
UNIT
cat > "$units/abyss-aglow-monitor.timer" <<'UNIT'
[Unit]
Description=Check Abyss Aglow every five minutes
[Timer]
OnStartupSec=1min
OnUnitActiveSec=5min
AccuracySec=15s
[Install]
WantedBy=timers.target
UNIT
systemd-analyze --user verify "$units/abyss-aglow-monitor.service" "$units/abyss-aglow-monitor.timer"
systemctl --user daemon-reload
systemctl --user enable --now abyss-aglow-monitor.timer
systemctl --user start abyss-aglow-monitor.service
