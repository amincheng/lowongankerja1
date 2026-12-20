#!/usr/bin/env bash
set -euo pipefail
umask 077
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

directory=${PG_LOCAL_ARCHIVE_DIRECTORY:-/var/backups/lowongan1}
install -d -m 0700 -- "$directory"
exec 9>"$directory/.lock"
flock -n 9

temporary=$(mktemp -- "$directory/.loker1.XXXXXXXX")
trap 'rm -f -- "$temporary"' EXIT
compose=(docker compose -f compose.production.yaml)
"${compose[@]}" exec -T db pg_dump -U karir --format=plain loker1 | gzip -c > "$temporary"
gzip -t -- "$temporary"
archive="$directory/loker1-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
mv -- "$temporary" "$archive"
find "$directory" -maxdepth 1 -type f \( -name 'loker1-????????T??????Z.sql.gz' -o -name 'loker1-????????T??????Z.dump' \) -mtime +13 -delete
printf 'Cadangan PostgreSQL tersimpan di %s\n' "$archive"
