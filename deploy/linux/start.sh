#!/usr/bin/env sh
set -eu
SITE_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "$SITE_ROOT/server"
exec ./fate-server -addr "${YUMING_ADDR:-127.0.0.1:18080}" -static-dir "$SITE_ROOT/site"
