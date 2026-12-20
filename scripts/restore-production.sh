#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

usage() {
  printf 'Gunakan bash scripts/restore-production.sh [--check] /lokasi/cadangan.sql.gz\n' >&2
  exit 2
}

check_only=0
if [[ ${1:-} == --check ]]; then
  check_only=1
  shift
fi
[[ $# == 1 && -f $1 && -r $1 ]] || usage
case "$1" in
  *.sql.gz) format=sql ;;
  *.dump) format=custom ;;
  *) usage ;;
esac
archive=$(realpath -- "$1")
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

exec 9>.deploy.lock
flock -n 9 || { printf 'Operasi database lain sedang berjalan.\n' >&2; exit 1; }

compose() { docker compose -f compose.production.yaml "$@"; }
database() {
  local name=$1
  shift
  compose exec -T db psql -X -qAt -v ON_ERROR_STOP=1 -U karir -d "$name" "$@"
}
database_exists() {
  database postgres -v name="$1" <<'SQL'
SELECT count(*) FROM pg_database WHERE datname = :'name';
SQL
}
swap_database() {
  database postgres -v candidate="$1" -v previous="$2" <<'SQL'
BEGIN;
ALTER DATABASE loker1 RENAME TO :"previous";
ALTER DATABASE :"previous" ALLOW_CONNECTIONS false;
ALTER DATABASE :"candidate" RENAME TO loker1;
ALTER DATABASE loker1 ALLOW_CONNECTIONS true;
COMMIT;
SQL
}
schema() {
  compose exec -T db pg_dump -U karir --schema-only --no-owner --no-privileges "$1" |
    sed -E '/^\\(un)?restrict /d'
}
start_web() {
  compose up -d --no-deps --no-build --wait --wait-timeout 60 web &&
    compose exec -T web node --input-type=module -e '
      for (const path of ["/api/categories", "/api/jobs", "/api/articles"]) {
        const response = await fetch("http://127.0.0.1:3001" + path, { signal: AbortSignal.timeout(5000) });
        if (!response.ok) {
          console.error(path, response.status);
          process.exit(1);
        }
        await response.json();
      }
    '
}

work=$(mktemp -d)
stamp=$(date -u +%Y%m%dT%H%M%SZ)
suffix="${stamp}_${RANDOM}${RANDOM}"
candidate="loker1_restore_$suffix"
previous="loker1_before_$suffix"
created=0
maintenance=0
backup_temp=
marker=/config/lowongankerja1-maintenance
proxy=${DEPLOY_MAINTENANCE_PROXY:-}
if [[ -z $proxy && -r .env ]]; then
  proxy=$(sed -n 's/^DEPLOY_MAINTENANCE_PROXY=//p' .env)
fi

cleanup() {
  local code=$? retired
  trap - EXIT
  if (( maintenance )); then
    # The old name is created only by a committed database swap.
    if retired=$(database_exists "$previous") &&
       { [[ $retired == 0 ]] || { compose stop web && swap_database "$previous" "$candidate"; }; } &&
       start_web && docker exec "$proxy" rm -f "$marker"; then
      maintenance=0
      printf 'Database sebelumnya aktif kembali.\n' >&2
    else
      printf 'Mode maintenance tetap aktif. Periksa database loker1, %s dan %s.\n' "$candidate" "$previous" >&2
      code=1
    fi
  fi
  if (( created && !maintenance )); then
    database postgres -v name="$candidate" <<'SQL' || code=1
DROP DATABASE IF EXISTS :"name";
SQL
  fi
  [[ -z $backup_temp ]] || rm -f -- "$backup_temp"
  rm -rf -- "$work"
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

if [[ $format == sql ]]; then
  gzip -t -- "$archive"
else
  compose exec -T db pg_restore --list < "$archive" > /dev/null
fi
database postgres -v name="$candidate" <<'SQL'
CREATE DATABASE :"name" WITH TEMPLATE template0 OWNER karir;
SQL
created=1
if [[ $format == sql ]]; then
  gzip -dc -- "$archive" | database "$candidate" --single-transaction --file=- > /dev/null
else
  compose exec -T db pg_restore -U karir --dbname="$candidate" --single-transaction < "$archive"
fi

schema loker1 > "$work/live.sql"
schema "$candidate" > "$work/restored.sql"
if ! cmp -s "$work/live.sql" "$work/restored.sql"; then
  printf 'Skema cadangan berbeda dari database produksi. Gunakan versi aplikasi yang sesuai atau siapkan migrasi cadangan terpisah.\n' >&2
  exit 1
fi

active_admin=$(database "$candidate" <<'SQL'
SET ROLE loker1_app;
SELECT EXISTS (
  SELECT FROM users WHERE role = 'super_admin' AND active AND NOT activation_pending AND archived_at IS NULL
);
SQL
)
[[ $active_admin == t ]] || { printf 'Cadangan tidak memiliki Super Admin aktif.\n' >&2; exit 1; }
database "$candidate" -F ' | ' <<'SQL'
SET ROLE loker1_app;
SELECT 'Akun', count(*) FROM users WHERE archived_at IS NULL
UNION ALL SELECT 'Lowongan', count(*) FROM jobs WHERE deleted_at IS NULL
UNION ALL SELECT 'Lamaran', count(*) FROM applications
UNION ALL SELECT 'Artikel', count(*) FROM articles WHERE deleted_at IS NULL;
SQL
if (( check_only )); then
  printf 'Uji pemulihan selesai. Database produksi masih aktif.\n'
  exit 0
fi

[[ -t 0 && -n $proxy ]] || { printf 'Pemulihan produksi memerlukan terminal interaktif dan konfigurasi proxy maintenance.\n' >&2; exit 1; }
docker exec "$proxy" test -d /config
docker exec "$proxy" test ! -e "$marker"
printf 'Data akan kembali ke kondisi saat file cadangan dibuat. Ketik PULIHKAN loker1 untuk melanjutkan.\n'
IFS= read -r confirmation
if [[ $confirmation != 'PULIHKAN loker1' ]]; then
  printf 'Pemulihan produksi dibatalkan.\n'
  exit 0
fi

backup_directory="${PG_LOCAL_ARCHIVE_DIRECTORY:-/var/backups/lowongan1}/restore"
install -d -m 0700 -- "$backup_directory"
backup_temp=$(mktemp -- "$backup_directory/.loker1.XXXXXXXX")
maintenance=1
docker exec "$proxy" touch "$marker"
compose stop web
compose exec -T db pg_dump -U karir --format=plain loker1 | gzip -c > "$backup_temp"
gzip -t -- "$backup_temp"
emergency_archive="$backup_directory/loker1-before-$suffix.sql.gz"
mv -- "$backup_temp" "$emergency_archive"
backup_temp=
printf 'Cadangan sebelum pemulihan tersedia di %s.\n' "$emergency_archive"

# A restored session can outlive its revocation in the live database.
database "$candidate" -c 'DELETE FROM sessions'
swap_database "$candidate" "$previous"
start_web
database loker1 -v release="restore-$suffix" <<'SQL'
INSERT INTO maintenance_history (operation, release, stage, status, finished_at)
VALUES ('database_update', :'release', 'Pemulihan cadangan PostgreSQL', 'succeeded', clock_timestamp());
SQL
docker exec "$proxy" rm -f "$marker"
maintenance=0
created=0
printf 'Pemulihan selesai. Database sebelumnya disimpan sebagai %s.\n' "$previous"
