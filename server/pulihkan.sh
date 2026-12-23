#!/bin/sh
# Memulihkan satu cadangan ke basis data BARU bernama $2. Tidak pernah menimpa basis data yang sudah ada.
set -eu
berkas=${1:-$(cat /cadangan/terakhir)}
tujuan=${2:?Nama basis data tujuan}
(cd /cadangan/db && sha256sum -c "$berkas.sha256" >/dev/null) || { echo "Cadangan $berkas rusak atau tidak lengkap."; exit 1; }
createdb "$tujuan"
# Hak akses tidak ikut dipulihkan, karena diatur ulang oleh scripts/peran-db.ts sesudahnya.
pg_restore --exit-on-error --no-acl -d "$tujuan" "/cadangan/db/$berkas"
echo "$berkas dipulihkan ke $tujuan."
