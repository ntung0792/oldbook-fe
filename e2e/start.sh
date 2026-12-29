#!/bin/sh
# Builds and starts a complete store with sample books for the browser tests: e2e/start.sh [folder of oldbook-be]
# Remove it with e2e/stop.sh when the tests are finished.
set -eu
cd "$(dirname "$0")/.."
server=${1:-../oldbook-be}

# Starts with an empty store every time. Unchanged code comes from the build cache, so this is still quick.
sh e2e/stop.sh
docker build --provenance=false -t oldbook-be:e2e "$server"
docker build --provenance=false -t oldbook-fe:e2e .

# A new key each time, so no private key is ever part of the repository.
GOOGLE_TEST_KEYS=$(node e2e/google-key.ts)
export GOOGLE_TEST_KEYS

store() {
	docker compose --env-file e2e/settings.env -f "$server/deploy/compose.yaml" -f e2e/test.compose.yaml "$@"
}
store up -d --wait < /dev/null
store run --rm -T api --command=add-sample-data
store run --rm -T -e OWNER_PASSWORD=local-only-password api --command=set-owner --username=owner
