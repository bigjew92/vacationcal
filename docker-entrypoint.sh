#!/bin/sh
set -eu
# The ./data bind mount is often created by Docker as root. Fix ownership once,
# then drop privileges to the unprivileged "node" user.
if [ "$(id -u)" = "0" ]; then
  mkdir -p /app/data
  chown -R node:node /app/data
  exec setpriv --reuid=node --regid=node --init-groups "$@"
fi
exec "$@"
