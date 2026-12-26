#!/bin/bash
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Node.js fehlt. Bitte von https://nodejs.org installieren (Version 20 oder neuer)."; read; exit 1; }
[ -f .env ] || cp .env.example .env
(sleep 1.5; open http://localhost:3000) &
node server.js
