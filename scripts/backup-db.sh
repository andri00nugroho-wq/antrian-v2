#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/antrian-rei}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
OUT_FILE="${BACKUP_DIR}/antrian-${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

if [[ -n "${DATABASE_URL:-}" ]]; then
  CLEAN_URL="${DATABASE_URL/postgresql+asyncpg:\/\//postgresql://}"
  pg_dump "${CLEAN_URL}" --no-owner --no-privileges | gzip > "${OUT_FILE}"
elif command -v docker >/dev/null 2>&1; then
  PG_PASS="${POSTGRES_PASSWORD:?POSTGRES_PASSWORD atau DATABASE_URL wajib diisi}"
  docker compose exec -T -e PGPASSWORD="${PG_PASS}" postgres \
    pg_dump -U antrian -d antrian --no-owner --no-privileges | gzip > "${OUT_FILE}"
else
  echo "Error: set DATABASE_URL atau jalankan di direktori Docker Compose." >&2
  exit 1
fi

find "${BACKUP_DIR}" -type f -name 'antrian-*.sql.gz' -mtime +"${RETENTION_DAYS}" -delete
echo "Backup tersimpan: ${OUT_FILE}"
