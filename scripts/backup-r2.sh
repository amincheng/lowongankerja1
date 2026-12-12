#!/usr/bin/env bash
set -euo pipefail
umask 077

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
: "${R2_BACKUP_ENDPOINT:?Isi endpoint S3 Cloudflare R2}"
: "${R2_BACKUP_AGE_RECIPIENT:?Isi public recipient age}"
bucket=${R2_BACKUP_BUCKET:-lowongankerja1-backups}
profile=${R2_BACKUP_AWS_PROFILE:-lowongankerja1-backup}

for executable in docker age aws; do
  command -v "$executable" >/dev/null || { printf '%s belum terpasang.\n' "$executable" >&2; exit 1; }
done

backup_dir=$(mktemp -d "${TMPDIR:-/tmp}/lowongankerja1-backup.XXXXXXXX")
dump="$backup_dir/loker1.dump"
encrypted="$dump.age"
uploaded=false
encrypted_ready=false

cleanup() {
  rm -f -- "$dump"
  if [[ "$uploaded" == true || "$encrypted_ready" == false ]]; then
    rm -f -- "$encrypted"
    rmdir -- "$backup_dir"
  else
    printf 'Unggahan belum terverifikasi. Salinan terenkripsi tersedia di %s\n' "$encrypted" >&2
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

compose=(docker compose -f compose.production.yaml)
"${compose[@]}" exec -T db pg_dump -U karir -Fc loker1 > "$dump"
"${compose[@]}" exec -T db pg_restore --list < "$dump" > /dev/null
age -r "$R2_BACKUP_AGE_RECIPIENT" -o "$encrypted" "$dump"
encrypted_ready=true
rm -f -- "$dump"

key="postgresql/loker1/$(date -u +%Y%m%dT%H%M%SZ)-${backup_dir##*.}.dump.age"
s3=(aws --profile "$profile" --region auto --endpoint-url "$R2_BACKUP_ENDPOINT")
"${s3[@]}" s3 cp "$encrypted" "s3://$bucket/$key" --only-show-errors
remote_size=$("${s3[@]}" s3api head-object --bucket "$bucket" --key "$key" --query ContentLength --output text)
local_size=$(wc -c < "$encrypted")
if [[ "${remote_size//[[:space:]]/}" != "${local_size//[[:space:]]/}" ]]; then
  printf 'Ukuran cadangan di R2 berbeda dari file lokal.\n' >&2
  exit 1
fi
uploaded=true
printf 'Cadangan terenkripsi tersimpan di s3://%s/%s\n' "$bucket" "$key"
