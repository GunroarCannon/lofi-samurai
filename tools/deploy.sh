#!/bin/sh
# Builds the game and puts only the finished files (dist) on Vercel: no sources, no models, no story drafts leave this machine.
# Usage: sh tools/deploy.sh
set -e
cd "$(dirname "$0")/.."
npm run build
cat > dist/vercel.json <<'J'
{
  "headers": [
    { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }] },
    { "source": "/(audio|fighters|fonts|fx|props|ui|weapons)/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=3600, stale-while-revalidate=86400" }] }
  ]
}
J
vercel link --yes --project lofi-samurai --cwd dist
vercel deploy --prod --yes --cwd dist
