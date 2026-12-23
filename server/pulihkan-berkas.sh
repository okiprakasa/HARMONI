#!/bin/sh
# Menyalin berkas yang hilang dari cadangan ke penyimpanan aplikasi. Berkas yang sudah ada tidak disentuh.
set -eu
umask 077
jumlah=0
cd /cadangan/berkas
find . -type f ! -name '*.sedang' > /tmp/daftar
while IFS= read -r f; do
  [ -e "/berkas/$f" ] && continue
  mkdir -p "/berkas/$(dirname "$f")"
  cp "$f" "/berkas/$f.sedang" && mv "/berkas/$f.sedang" "/berkas/$f" || exit 1
  jumlah=$((jumlah + 1))
done < /tmp/daftar
# Aplikasi berjalan sebagai pengguna 1000, bukan root.
chown -R 1000:1000 /berkas
echo "$jumlah berkas dikembalikan dari cadangan."
