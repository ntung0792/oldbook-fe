#!/bin/sh
# Builds and starts a complete store with sample books for the browser tests: e2e/start.sh [folder of oldbook-be]
set -eu
cd "$(dirname "$0")/.."
server=${1:-../oldbook-be}

docker build -t oldbook-be:e2e "$server"
docker build -t oldbook-fe:e2e .

# A new key each time, so no private key is ever part of the repository.
GOOGLE_TEST_KEYS=$(node e2e/google-key.ts)
export GOOGLE_TEST_KEYS

store() {
	docker compose --env-file e2e/settings.env -f "$server/deploy/compose.yaml" -f e2e/google.compose.yaml "$@"
}
# Starts with an empty store every time. Only the data of earlier browser tests is deleted.
store down --volumes
store up -d --wait
store run --rm -T api --command=add-sample-data
store run --rm -T -e OWNER_PASSWORD=local-only-password api --command=set-owner --username=owner
