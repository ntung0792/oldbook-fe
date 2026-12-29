#!/bin/sh
# Removes the store of the browser tests: its containers, network and images. It never deletes a volume. The data of
# the tests was only in memory.
set -eu
docker compose -p oldbook-e2e down
for image in oldbook-be:e2e oldbook-fe:e2e; do
	if docker image inspect "$image" > /dev/null 2>&1; then docker image rm "$image" > /dev/null; fi
done
