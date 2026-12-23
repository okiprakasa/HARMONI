#!/bin/sh
# Mencadangkan basis data dan berkas. "sekali" untuk sekarang, "harian" untuk berjalan terus setiap malam.
set -eu
umask 077
cadangkan() {
  cap=$(date +%Y%m%d-%H%M%S)
  mkdir -p /cadangan/db /cadangan/berkas
  # Basis data lebih dulu. Berkas tidak pernah diubah, jadi semua yang tercatat di dalamnya pasti ikut tersalin sesudahnya.
  pg_dump -d harmoni -Fc -f "/cadangan/db/.sedang-$cap"
  pg_restore -l "/cadangan/db/.sedang-$cap" >/dev/null
  (cd /berkas && find . -type f) | while IFS= read -r f; do
    [ -e "/cadangan/berkas/$f" ] && continue
    mkdir -p "/cadangan/berkas/$(dirname "$f")"
    cp "/berkas/$f" "/cadangan/berkas/$f.sedang" && mv "/cadangan/berkas/$f.sedang" "/cadangan/berkas/$f" || exit 1
  done
  (cd /cadangan/db && mv ".sedang-$cap" "harmoni-$cap.dump" && sha256sum "harmoni-$cap.dump" > "harmoni-$cap.dump.sha256")
  echo "harmoni-$cap.dump" > /cadangan/terakhir && chmod 644 /cadangan/terakhir
  # Hanya cadangan basis data buatan skrip ini yang dibuang bila sudah lama. Salinan berkas tetap disimpan.
  find /cadangan/db -maxdepth 1 -type f \( -name 'harmoni-*.dump' -o -name 'harmoni-*.dump.sha256' -o -name '.sedang-*' \) -mtime "+${SIMPAN_HARI:-30}" -delete
  echo "$(date '+%F %T') Cadangan selesai: harmoni-$cap.dump, $(find /cadangan/berkas -type f | wc -l | tr -d ' ') berkas."
}
if [ "${1:-sekali}" = harian ]; then
  trap 'exit 0' TERM INT
  while :; do
    # Angka berawalan nol dibaca sebagai oktal oleh sh, jadi nolnya dilepas.
    jam=$(date +%H); menit=$(date +%M); detik=$(date +%S); tuju=${JAM_CADANGAN#0}
    tunggu=$(( ( ${tuju:-0} * 3600 - ( ${jam#0} * 3600 + ${menit#0} * 60 + ${detik#0} ) + 86400 ) % 86400 ))
    sleep $((tunggu + 1)) & wait $!
    sh "$0" sekali || echo "$(date '+%F %T') Cadangan GAGAL. Periksa ruang diska dan basis data."
  done
fi
cadangkan
