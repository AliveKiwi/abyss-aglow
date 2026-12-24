#!/bin/sh
# Created by AA-135. Run from the project root after preview deployment.
set -eu
: "${CLOUDFLARE_ACCOUNT_ID:?Choose the account containing the private preview}"
: "${PREVIEW_URL:?Set the preview Worker origin used by deploy:release}"
node -e 'if (!/^https:\/\/abyss-aglow-preview\.[a-z0-9-]+\.workers\.dev$/.test(process.env.PREVIEW_URL)) throw Error("Expected the private preview Worker origin")'
umask 077
dir="$PWD/releases/preview-tls"
mkdir -p "$dir"
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=127.0.0.1 \
  -addext subjectAltName=IP:127.0.0.1 -keyout "$dir/key.pem" -out "$dir/cert.pem" -quiet
exec node_modules/.bin/wrangler dev --config tools/preview/wrangler.jsonc \
  --ip 127.0.0.1 --port 19135 --local-protocol https \
  --https-cert-path "$dir/cert.pem" --https-key-path "$dir/key.pem" \
  --var "PREVIEW_URL:$PREVIEW_URL" --show-interactive-dev-session=false
