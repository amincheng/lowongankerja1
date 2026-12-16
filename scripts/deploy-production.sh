#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

release=${1:-}
if [[ $# != 1 || ! $release =~ ^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$ ]]; then
  printf 'Gunakan bash scripts/deploy-production.sh <versi-rilis>\n' >&2
  exit 2
fi

exec 9>.deploy.lock
if ! flock -n 9; then
  printf 'Deployment lain sedang berjalan.\n' >&2
  exit 1
fi

if [[ -z ${DB_BACKUP_READER_GID:-} && -r .env ]]; then
  DB_BACKUP_READER_GID=$(sed -n 's/^DB_BACKUP_READER_GID=//p' .env)
fi
export DB_BACKUP_READER_GID=${DB_BACKUP_READER_GID:-1000}

compose() { docker compose -f compose.production.yaml "$@"; }
history() { compose exec -T db psql -X -qAt -v ON_ERROR_STOP=1 -U karir -d loker1 "$@"; }

proxy_container=${DEPLOY_MAINTENANCE_PROXY:-}
if [[ -z $proxy_container && -r .env ]]; then
  proxy_container=$(sed -n 's/^DEPLOY_MAINTENANCE_PROXY=//p' .env)
fi
if [[ -z $proxy_container ]]; then
  printf 'DEPLOY_MAINTENANCE_PROXY wajib diisi untuk deploy produksi.\n' >&2
  exit 1
fi
docker exec "$proxy_container" test -d /config

compose up -d --no-recreate --wait --wait-timeout 45 db
history < server/database/schema/maintenance-history.sql >/dev/null
deployment_id=$(history -v release="$release" <<'SQL'
INSERT INTO maintenance_history (operation, release, stage)
VALUES ('deployment', :'release', 'Build image') RETURNING id;
SQL
)

previous_image=
backup_temp=
switched=0
maintenance_on=0
migration_started=0

stage() {
  history -v id="$deployment_id" -v stage="$1" <<'SQL'
UPDATE maintenance_history SET stage = :'stage' WHERE id = :'id' AND status = 'running';
SQL
}

finish() {
  history -v id="$deployment_id" -v status="$1" <<'SQL'
UPDATE maintenance_history SET status = :'status', finished_at = clock_timestamp()
WHERE id = :'id' AND status = 'running';
SQL
}

rollout() { compose up -d --no-deps --no-build --wait --wait-timeout 60 web; }

stop_maintenance() {
  if (( maintenance_on )); then
    docker exec "$proxy_container" rm -f /config/lowongankerja1-maintenance || return
    maintenance_on=0
  fi
}

on_exit() {
  local code=$?
  trap - EXIT
  if [[ -n $backup_temp ]]; then rm -f -- "$backup_temp"; fi
  if (( code != 0 )); then
    if (( migration_started )) && [[ ${DEPLOY_SCHEMA_REQUIRES_NEW_WEB:-0} == 1 ]]; then
      stage 'Skema memerlukan versi web baru. Periksa migrasi dan cadangan sebelum pemulihan.' || true
    elif [[ -n $previous_image ]]; then
      if ! docker image tag "$previous_image" lowongankerja1-web:latest; then
        stage 'Pemulihan image web gagal' || true
      elif (( switched || maintenance_on )); then
        if rollout; then
          stage 'Image web sebelumnya dipulihkan' || true
          stop_maintenance || printf 'Mode maintenance belum dapat dinonaktifkan.\n' >&2
        else
          stage 'Pemulihan image web gagal' || true
        fi
      fi
    fi
    if (( maintenance_on )); then
      printf 'Mode maintenance tetap aktif karena pemulihan belum terkonfirmasi.\n' >&2
    fi
    finish failed || printf 'Status deployment belum dapat diperbarui.\n' >&2
  fi
  exit "$code"
}
trap on_exit EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

previous_container=$(compose ps -q web)
if [[ -n $previous_container ]]; then
  previous_image=$(docker inspect --format '{{.Image}}' "$previous_container")
fi
if [[ ${DEPLOY_PREBUILT_IMAGE:-} == 1 ]]; then
  image="lowongankerja1-web:release-$release"
  image_revision=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")
  if [[ $image_revision != "$release" ]]; then
    printf 'Versi image siap pakai tidak cocok dengan rilis.\n' >&2
    exit 1
  fi
  docker image tag "$image" lowongankerja1-web:latest
else
  compose build web
fi
stage 'Aktivasi mode maintenance'
docker exec "$proxy_container" touch /config/lowongankerja1-maintenance
maintenance_on=1
stage 'Menghentikan aplikasi sebelum cadangan'
compose stop web
stage 'Cadangan PostgreSQL'
install -d -m 0750 .database-backups
chgrp -- "$DB_BACKUP_READER_GID" .database-backups
backup_temp=$(mktemp .database-backups/.loker1.XXXXXXXX)
compose exec -T db pg_dump -U karir -Fc loker1 > "$backup_temp"
compose exec -T db pg_restore --list < "$backup_temp" >/dev/null
chmod 0640 "$backup_temp"
chgrp -- "$DB_BACKUP_READER_GID" "$backup_temp"
mv -f -- "$backup_temp" .database-backups/latest.dump
backup_temp=
stage 'Migrasi database'
migration_started=1
compose run --rm -T -e "RELEASE_VERSION=$release" migrate
stage 'Pemeriksaan web dan koneksi database'
switched=1
rollout
if [[ ${DEPLOY_SCHEMA_REQUIRES_NEW_WEB:-0} == 1 ]]; then
  compose exec -T web node --input-type=module -e '
    import { pool } from "./server/database/pool.js";
    try {
      await pool.query("SELECT paid_years FROM promotion_settings WHERE singleton");
      await pool.query("SELECT id, payment_years, listing_starts_at FROM candidate_promotions LIMIT 0");
      await pool.query("SELECT registered_at, activated_at FROM users LIMIT 0");
    } finally {
      await pool.end();
    }
  '
fi
stage 'Web sehat'
stop_maintenance
finish succeeded
printf 'Deployment %s selesai. ID riwayat %s.\n' "$release" "$deployment_id"
