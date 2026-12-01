#!/bin/sh
set -e

node dist/db/migrate.js

if [ "$SEED_DEMO_DATA" = "true" ]; then
    node dist/db/seed.js
fi

exec node dist/server.js
