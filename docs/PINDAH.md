# Pindah ke komputer lain

Panduan hari H. Alamat `harmoni.work` tetap sama, dan HP tidak perlu memasang ulang. Selama pindah, alamatnya tidak bisa dibuka, biasanya sekitar satu jam.

**Komputer barunya Windows?** Pakai [PINDAH-WINDOWS.md](PINDAH-WINDOWS.md), yang langkahnya khusus.

## Sebelum hari H

- [ ] Komputer baru punya ruang kosong paling sedikit 20 GB dan memori 16 GB.
- [ ] Aplikasi Claude terpasang dan sudah masuk di komputer baru.
- [ ] Siapkan AirDrop atau flashdisk.

## 1. Di komputer lama

Buka Claude di folder HARMONI, lalu tulis:

```text
Hari ini HARMONI pindah ke komputer lain. Jalankan skill pindah-harmoni untuk komputer lama.
```

Hasilnya folder `Pindahan-HARMONI` di folder pengguna.

## 2. Salin foldernya

Salin `Pindahan-HARMONI` ke folder pengguna di komputer baru lewat AirDrop atau flashdisk. Isinya kunci, jadi jangan lewat chat, email, atau penyimpanan awan.

Folder `Acuan` dan `desain` tidak ikut. Salin sendiri bila masih diperlukan.

## 3. Di komputer baru

Buka Claude, pilih folder pengguna, lalu salin seluruh teks ini:

```text
Pasang HARMONI di komputer ini, pindahan dari komputer lama. Saya bukan programmer, jadi kerjakan sendiri sejauh bisa dan pakai bahasa sehari-hari.

Paket pindahannya ada di folder Pindahan-HARMONI di folder pengguna saya. Isinya kunci rahasia: jangan tampilkan isinya, jangan unggah, dan jangan masukkan ke Git.

1. Periksa folder Pindahan-HARMONI ada dan berisi berkas SIDIK. Bila tidak ada, berhenti dan beri tahu saya.
2. Periksa Git, Node.js 24 atau lebih baru, dan Docker beserta Docker Compose. Sebutkan yang belum ada, minta izin saya sekali, lalu pasang dari sumber resminya. Di Mac pakai Homebrew dan Colima dengan memori 6 GB. Pastikan Docker berjalan, dan menyala sendiri saat komputer dihidupkan.
3. Di folder Projects di folder pengguna saya (buat bila belum ada), ambil kodenya:
   git clone -c core.autocrlf=false https://github.com/okiprakasa/HARMONI.git
   Jangan menjalankan "docker compose up" atau "npm run siapkan" sebelum langkah 4, karena pemasangan menolak basis data yang sudah berisi.
4. Di folder itu jalankan "npm ci", lalu "node scripts/pindah.mjs pasang". Bila terputus karena jaringan, ulangi perintah yang sama. Bila muncul BATAL, baca sebabnya dan jangan menghapus data apa pun tanpa bertanya kepada saya.
5. Pastikan http://localhost:3000/api/sehat menjawab sehat, dan jumlah baris tabel permohonan tidak nol.
6. Tanyakan kepada saya: "Apakah alamatnya sudah dilepas di komputer lama?" Tunggu jawaban saya. Setelah saya jawab sudah, jalankan "node scripts/pindah.mjs sambung".
7. Pastikan https://harmoni.work/api/sehat menjawab sehat.
8. Periksa .claude/hooks/cadangan.mjs. Alamat folder Google Drive di dalamnya milik Mac lama. Bila folder itu tidak ada di sini, sesuaikan dan uji dengan "node .claude/hooks/cadangan.mjs --paksa".
9. Periksa "gh auth status". Bila belum masuk, pandu saya masuk ke GitHub.
10. Laporkan singkat: apa yang sudah berjalan, apa yang belum, dan cara saya mencobanya. Ingatkan saya menghapus folder Pindahan-HARMONI di kedua komputer, dan membuka sesi Claude berikutnya langsung di folder Projects/HARMONI.
```

## 4. Periksa

- [ ] `https://harmoni.work` terbuka di HP.
- [ ] Masuk dengan akun contoh berhasil. Kode masuknya di http://localhost:8025, di komputer baru.
- [ ] Notifikasi masih masuk ke HP.
- [ ] Folder `Pindahan-HARMONI` sudah dihapus di kedua komputer, juga di flashdisk.

## Bila gagal, kembali ke komputer lama

Data di komputer lama tidak dihapus. Pastikan komputer baru tidak tersambung (`node scripts/pindah.mjs lepas` di sana), lalu di komputer lama jalankan:

```bash
node scripts/pindah.mjs sambung
```

Jangan menyambungkan alamatnya dari dua komputer sekaligus. Pengunjung akan terbagi ke dua basis data, dan datanya tampak hilang lalu muncul lagi.
