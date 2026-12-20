#!/bin/sh
# Run with npm run server and npm run dev in separate terminals.
curl -fsS http://localhost:5173/api/health | grep -Eq '"ok"[[:space:]]*:[[:space:]]*true'
