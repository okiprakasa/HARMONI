# Memasang HARMONI di server resmi

Panduan ini untuk pengelola server (Unit TI). Semua pekerjaan dilakukan lewat satu perintah, `./server/harmoni`, dari folder HARMONI di server.

## Yang disiapkan

| Kebutuhan | Keterangan |
|---|---|
| Server | Linux 64-bit, 4 inti, memori 16 GB (paling sedikit 10 GB), Docker dengan Compose v2 |
| Diska data | 100 GB untuk permulaan. Lebih banyak bila arsip pindai banyak |
| Diska cadangan | **Diska lain**, bukan diska tempat Docker menyimpan data. Sebaiknya terenkripsi, karena isinya dokumen asli |
| Alamat | Satu nama alamat dengan sertifikat HTTPS yang dipercaya HP pegawai |
| Email | Server SMTP dan alamat pengirim resmi. Tanpa email, tidak ada yang bisa masuk |
| Jaringan keluar | Notifikasi HP: `fcm.googleapis.com`, `*.push.apple.com`, `*.notify.windows.com`, `updates.push.services.mozilla.com`. Pembaruan antivirus: `database.clamav.net` |

Tanpa jaringan keluar, aplikasi tetap berjalan. Yang berhenti hanya notifikasi HP dan pembaruan antivirus.

## Pemasangan pertama

1. Salin folder HARMONI versi yang akan dipasang ke server. Yang dipakai hanya `compose.server.yaml` dan folder `server`.
2. Buat isian awal. Nama paket dan versinya ada di halaman Packages pada repositori GitHub. Versi adalah kode panjang pada cabang `main`, bukan kata `main`.

   ```bash
   ./server/harmoni siapkan ghcr.io/PEMILIK/harmoni VERSI
   ```

3. Buka `.env.server` dan isi baris yang kosong. Sandi yang memuat tanda dolar diapit tanda kutip tunggal, misalnya `SMTP_PASS='rahasia$123'`. Bila `SMTP_USER` diisi, server emailnya harus mendukung sambungan terenkripsi (STARTTLS, atau port 465), karena sandi dan kode masuk tidak dikirim terbuka.
4. **Simpan `KUNCI_RAHASIA` di tempat lain**, misalnya brankas sandi Unit TI. Kunci ini tidak ikut di dalam cadangan. Bila hilang, NPWP dan isi notifikasi tidak bisa dibaca lagi, dan semua authenticator harus dilepas lalu dipasang ulang.
5. Jalankan, lalu buat admin pertama.

   ```bash
   ./server/harmoni pasang
   ```

   ```bash
   ./server/harmoni admin "Nama Lengkap" nama@alamat-resmi
   ```

   Domain alamat admin itu otomatis menjadi domain email dinas yang boleh menerima kode masuk. Bila alamatnya salah ketik, ulangi perintah yang sama sebelum adminnya pernah masuk.

   Bila admin satu-satunya kehilangan HP authenticator sekaligus kode cadangannya:

   ```bash
   ./server/harmoni lepas-authenticator nama@alamat-resmi
   ```

6. Pasang proksi HTTPS (bagian berikutnya), lalu masuk sebagai admin dan isi: pengguna, hari libur, dasar tertulis aturan jam, dan kolom yang tampil untuk PTSP.

Server resmi mulai dengan basis data kosong. Data contoh dari prototipe tidak ikut.

## Proksi HTTPS

Aplikasi hanya mendengarkan di `127.0.0.1:3000`. Jangan mengubah `HARMONI_BIND` ke alamat yang bisa dijangkau pengguna, karena batas percobaan bisa dilewati dengan alamat palsu. Contoh untuk nginx:

```nginx
server {
  listen 443 ssl;
  server_name harmoni.contoh.go.id;
  ssl_certificate     /etc/ssl/harmoni.crt;
  ssl_certificate_key /etc/ssl/harmoni.key;

  # Satu berkas paling besar 25 MB. Selebihnya ruang untuk isian lain.
  client_max_body_size 30m;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    # Alamat pengunjung harus menjadi yang terakhir di baris ini.
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto https;
    proxy_read_timeout 120s;
  }
}
```

Bila ada dua proksi berlapis, proksi yang paling dekat dengan aplikasi harus menulis alamat pengunjung yang sebenarnya. Bila tidak, semua orang dihitung sebagai satu alamat dan cepat terkena batas percobaan. `APP_URL` harus sama persis dengan alamat yang dibuka pengguna.

## Sehari-hari

| Perintah | Kegunaan |
|---|---|
| `./server/harmoni status` | Keadaan aplikasi, antrean, email, dan cadangan. Kode keluarnya bukan nol bila ada masalah |
| `./server/harmoni log` | Catatan terakhir aplikasi |
| `./server/harmoni cadangkan` | Mencadangkan sekarang, di luar jadwal |
| `./server/harmoni uji-pulih` | Memulihkan cadangan terakhir ke basis data sementara, memeriksa isinya, lalu membuang yang sementara itu |
| `./server/harmoni henti` | Menghentikan semuanya. Data tidak hilang |

Jalankan `status` secara terjadwal dan kirim hasilnya ke pemantau server, karena cadangan yang gagal tidak terlihat dari layar aplikasi. Contoh baris cron:

```
0 8 * * * cd /opt/harmoni && ./server/harmoni status > /tmp/harmoni-status 2>&1 || mail -s "HARMONI perlu diperiksa" ti@alamat-resmi < /tmp/harmoni-status
```

## Cadangan

- Berjalan sendiri setiap malam pada `JAM_CADANGAN` (WIB). Isinya basis data dan semua berkas.
- Cadangan basis data disimpan `SIMPAN_HARI` hari. Salinan berkas tidak pernah dibuang.
- Cadangan tidak dienkripsi oleh HARMONI. Pakai diska terenkripsi dan batasi siapa yang bisa membukanya.
- Jalankan `uji-pulih` paling sedikit sebulan sekali, dan sekali sebelum data asli pertama masuk. Hasil yang benar berakhir dengan `UJI PULIH BERHASIL.`

## Memulihkan

Perintah ini mengembalikan isi aplikasi ke satu cadangan. Isi yang sekarang tidak dihapus, hanya diganti namanya menjadi `harmoni_lama_...`.

```bash
./server/harmoni pulihkan
```

Tanpa nama berkas, yang dipakai cadangan terakhir. Untuk memilih yang lain, tulis namanya, misalnya `./server/harmoni pulihkan harmoni-20261224-010001.dump`.

**Pindah ke server baru:**

1. Salin folder cadangan ke server baru. Isinya hanya bisa dibaca root, jadi pakai `sudo`.
2. Jalankan `siapkan` dengan versi yang sama, isi `.env.server`, lalu ganti `KUNCI_RAHASIA`, `VAPID_PUBLIC_KEY`, dan `VAPID_PRIVATE_KEY` dengan nilai dari server lama.
3. Jalankan `pasang`, lalu `pulihkan`.

## Pembaruan

1. Salin `compose.server.yaml` dan folder `server` dari versi baru.
2. Jalankan `./server/harmoni perbarui VERSI`.

Perintah itu mencadangkan dulu, memperbarui, lalu memeriksa kesehatannya. Bila versi baru tidak sehat, aplikasinya kembali sendiri ke versi sebelumnya. Bila versi sebelumnya ternyata tidak cocok lagi dengan susunan data yang baru, jalankan `pulihkan` untuk kembali ke cadangan yang dibuat tepat sebelum pembaruan.

Perbarui paling sedikit sebulan sekali, supaya perbaikan keamanan ikut terpasang.

## Sebelum data asli masuk

- [ ] Alamat HTTPS terbuka di HP Android dan iPhone, dan notifikasinya diterima.
- [ ] Kode masuk sampai ke email resmi.
- [ ] `status` tidak melaporkan masalah.
- [ ] `uji-pulih` berhasil memakai cadangan di diska lain.
- [ ] `KUNCI_RAHASIA` sudah disimpan di tempat lain.
- [ ] Unit TI selesai memeriksa keamanan, dan penanganan data dicocokkan dengan KEP-242/BC/2025.
- [ ] Hari libur tahun berjalan dan tahun berikutnya sudah lengkap.
