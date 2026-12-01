#!/bin/sh
# Run the site tests: local only, headless Chrome, fake Supabase, no network. SITE_INDEX=<file> tests another index.html.
cd "$(dirname "$0")" && exec node --test --test-concurrency=2 --test-timeout=60000 './*.test.mjs'
