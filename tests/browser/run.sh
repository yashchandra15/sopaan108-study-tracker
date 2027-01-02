#!/usr/bin/env bash
# Run in a disposable checkout. This creates a Next.js build for the local fixture.
set -euo pipefail
cd "$(dirname "$0")/../.."
export NEXT_PUBLIC_SUPABASE_URL=http://localhost:4123
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_test
export SUPABASE_SECRET_KEY=sb_secret_testing
export NEXT_TELEMETRY_DISABLED=1
npm run build
python3 tests/browser/fixture.py &
stub=$!
node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3122 &
server=$!
trap 'kill "$stub" "$server" 2>/dev/null || true' EXIT
for attempt in {1..30}
do
  kill -0 "$server" "$stub"
  if curl -fsS http://127.0.0.1:3122/terms > /dev/null 2>&1; then break; fi
  sleep 1
done
node tests/browser/companion.mjs
