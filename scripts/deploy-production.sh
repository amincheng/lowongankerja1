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

compose() { docker compose -f compose.production.yaml "$@"; }
history() { compose exec -T db psql -X -qAt -v ON_ERROR_STOP=1 -U karir -d loker1 "$@"; }

compose up -d --no-recreate --wait --wait-timeout 45 db
history < server/database/schema/maintenance-history.sql >/dev/null
deployment_id=$(history -v release="$release" <<'SQL'
INSERT INTO maintenance_history (operation, release, stage)
VALUES ('deployment', :'release', 'Build image') RETURNING id;
SQL
)

previous_image=
switched=0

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

on_exit() {
  local code=$?
  trap - EXIT
  if (( code != 0 )); then
    if [[ -n $previous_image ]]; then
      if ! docker image tag "$previous_image" lowongankerja1-web:latest; then
        stage 'Pemulihan image web gagal' || true
      elif (( switched )); then
        if rollout; then
          stage 'Pemeriksaan web gagal, image sebelumnya dipulihkan' || true
        else
          stage 'Pemulihan image web gagal' || true
        fi
      fi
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
compose build web
stage 'Migrasi database'
compose run --rm -T -e "RELEASE_VERSION=$release" migrate
stage 'Pemeriksaan web dan koneksi database'
switched=1
rollout
finish succeeded
printf 'Deployment %s selesai. ID riwayat %s.\n' "$release" "$deployment_id"
