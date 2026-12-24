# Pindah ke PC Windows

Rencana lengkap memindahkan HARMONI dari Mac ke PC Windows. Alamat `harmoni.work` tetap sama dan HP tidak perlu memasang ulang.

| Tahap | Kapan | Di mana | Perkiraan |
|---|---|---|---|
| A. Siapkan PC | Beberapa hari sebelumnya | PC Windows | 1 sampai 2 jam, sebagian besar menunggu unduhan |
| B. Kemas | Hari H | Mac | 10 menit |
| C. Pasang | Hari H | PC Windows | 30 sampai 60 menit |
| D. Periksa dan rapikan | Hari H | HP dan PC | 15 menit |

`harmoni.work` hanya mati selama tahap B dan C. Tahap A tidak mengganggu apa pun, jadi kerjakan lebih dulu.

## Syarat PC

- [ ] Windows 11 yang sudah diperbarui. Edisi Home cukup.
- [ ] Memori 16 GB (paling sedikit 8 GB) dan ruang kosong 40 GB.
- [ ] Anda tahu sandi administratornya. PC kantor yang dikunci Unit TI biasanya tidak bisa dipakai.
- [ ] Aplikasi Claude terpasang dan sudah masuk.
- [ ] Flashdisk berformat exFAT, supaya terbaca di Mac dan Windows. AirDrop tidak bisa ke Windows.

**Docker yang dipakai.** Panduan ini memakai [Rancher Desktop](https://rancherdesktop.io), yang gratis dan bersumber terbuka. Docker Desktop juga bisa, tetapi [menurut ketentuannya](https://docs.docker.com/subscription/desktop-license/) instansi pemerintah harus berlangganan. Pasang salah satu saja.

## A. Siapkan PC

Buka Claude di PC, buka tab Code, pilih folder pengguna (`C:\Users\nama-anda`), lalu salin seluruh teks ini:

```text
Siapkan PC Windows ini untuk menjalankan HARMONI. Aplikasinya belum dipasang hari ini, hanya program pendukungnya. Saya bukan programmer, jadi kerjakan sendiri sejauh bisa dan pakai bahasa sehari-hari.

1. Periksa dan laporkan: versi Windows (harus 11), memori, ruang kosong, dan apakah virtualisasi menyala. Bila virtualisasi mati, jelaskan cara menyalakannya di BIOS untuk merek PC ini, lalu berhenti sampai saya selesai.
2. Tampilkan daftar program yang belum ada dari daftar ini, lalu minta izin saya sekali: WSL 2 (wsl --install --no-distribution), Git.Git, OpenJS.NodeJS.LTS, GitHub.cli, SUSE.RancherDesktop. Pasang lewat winget. Bila jendela izin administrator muncul, beri tahu saya untuk menyetujuinya. Jangan memasang Docker Desktop bersamaan dengan Rancher Desktop.
3. Bila perlu menyalakan ulang PC, beri tahu saya apa yang harus saya tulis setelah kembali.
4. Pandu saya mengatur Rancher Desktop: mesin kontainer "dockerd (moby)", Kubernetes dimatikan, dan menyala sendiri saat masuk Windows.
5. Pastikan perintah ini berhasil di terminal baru: git --version, node --version (24 atau lebih baru), gh --version, docker compose version, docker run --rm hello-world.
6. Pandu saya masuk ke GitHub dengan "gh auth login" lewat peramban, lalu jalankan "gh auth setup-git".
7. Periksa port 3000, 5432, 8025, 1025, dan 3310 tidak dipakai program lain.
8. Laporkan apa yang siap dan apa yang belum.
```

Lalu atur sendiri di Windows:

- [ ] **Setelan, Sistem, Daya:** saat tersambung listrik, PC tidak pernah tidur. Di laptop, menutup layar juga tidak menidurkannya.
- [ ] **Google Drive untuk komputer** terpasang, dengan akun yang menyimpan folder `HARMONI/Cadangan Aturan`.

## B. Kemas di Mac

1. Buka Claude di folder HARMONI di Mac, lalu tulis:

   ```text
   Hari ini HARMONI pindah ke PC Windows. Jalankan skill pindah-harmoni untuk komputer lama.
   ```

2. Catat jumlah permohonan yang disebutkan Claude.
3. Salin folder `Pindahan-HARMONI` dari folder pengguna Mac ke flashdisk, lalu keluarkan flashdisknya dengan benar.

Isinya kunci. Jangan mengirimnya lewat chat, email, atau penyimpanan awan. Folder `Acuan` dan `desain` tidak ikut, jadi salin sendiri bila masih diperlukan.

## C. Pasang di PC

1. Salin folder `Pindahan-HARMONI` dari flashdisk ke folder pengguna, sehingga menjadi `C:\Users\nama-anda\Pindahan-HARMONI`. Jangan ke Desktop atau Documents, karena keduanya sering ikut terunggah ke OneDrive.
2. Pastikan Rancher Desktop sudah berjalan.
3. Buka Claude di folder pengguna, lalu salin seluruh teks ini:

```text
Pasang HARMONI di PC Windows ini, pindahan dari Mac. Program pendukungnya sudah disiapkan. Saya bukan programmer, jadi kerjakan sendiri sejauh bisa dan pakai bahasa sehari-hari.

Paket pindahannya ada di folder Pindahan-HARMONI di folder pengguna saya. Isinya kunci rahasia: jangan tampilkan isinya, jangan unggah, dan jangan masukkan ke Git.

1. Periksa folder Pindahan-HARMONI ada dan berisi berkas SIDIK, dan "docker info" berhasil. Bila tidak, berhenti dan beri tahu saya.
2. Di folder Projects di folder pengguna saya (buat bila belum ada, jangan di dalam OneDrive), jalankan:
   git clone https://github.com/okiprakasa/HARMONI.git
   Jangan menjalankan "docker compose up" atau "npm run siapkan" sebelum langkah 3, karena pemasangan menolak basis data yang sudah berisi.
3. Di folder HARMONI itu jalankan "npm ci", lalu "node scripts/pindah.mjs pasang". Ini bisa memakan waktu 20 menit pada kali pertama. Bila terputus karena jaringan, ulangi perintah yang sama. Bila muncul BATAL, baca sebabnya dan jangan menghapus data apa pun tanpa bertanya kepada saya.
4. Pastikan http://localhost:3000/api/sehat menjawab sehat. Sebutkan jumlah baris tabel permohonan, dan tanyakan apakah sama dengan catatan saya dari Mac.
5. Tanyakan kepada saya: "Apakah alamatnya sudah dilepas di Mac?" Tunggu jawaban saya. Setelah saya jawab sudah, jalankan "node scripts/pindah.mjs sambung", lalu pastikan https://harmoni.work/api/sehat menjawab sehat.
6. Samakan nama dan email Git di folder ini dengan commit terakhir (git log -1 --format="%an %ae").
7. Jalankan "node .claude/hooks/cadangan.mjs --paksa" untuk memastikan cadangan ke Google Drive berjalan. Bila gagal, periksa huruf diska Google Drive.
8. Siapkan alat untuk mengembangkan, setelah minta izin saya sekali: Poppler (oschwartz10612.Poppler) dan Tesseract (tesseract-ocr.tesseract, atau UB-Mannheim.TesseractOCR) lewat winget, beserta data bahasa Indonesia (ind). Pastikan pdftotext, pdftoppm, dan tesseract terbaca di terminal, dan "tesseract --list-langs" memuat ind dan eng. Lalu jalankan "npx playwright install chromium webkit".
9. Jalankan "node scripts/kirim.mjs --periksa". Tidak ada yang dikirim oleh perintah ini. Bila ada yang gagal khusus karena Windows, laporkan kepada saya dan jangan melonggarkan ujinya.
10. Laporkan singkat: apa yang sudah berjalan, apa yang belum, dan cara saya mencobanya. Ingatkan saya membuka sesi Claude berikutnya langsung di folder Projects\HARMONI.
```

Langkah 8 dan 9 boleh menyusul di hari lain. `harmoni.work` sudah hidup setelah langkah 5.

## D. Periksa dan rapikan

- [ ] `https://harmoni.work` terbuka di HP lewat data seluler.
- [ ] Masuk dengan akun contoh berhasil. Kode masuknya di http://localhost:8025, di PC.
- [ ] Jumlah permohonan sama dengan catatan dari Mac.
- [ ] Notifikasi masih masuk ke HP.
- [ ] Nyalakan ulang PC, masuk ke Windows, tunggu lima menit. `harmoni.work` harus hidup lagi tanpa disentuh.
- [ ] Hapus folder `Pindahan-HARMONI` di Mac, PC, dan flashdisk, lalu kosongkan tempat sampahnya.

Biarkan HARMONI di Mac apa adanya selama dua minggu sebagai cadangan, tetapi jangan dipakai bekerja. Perubahan di sana tidak ikut ke PC.

## Bila ada masalah

| Gejala | Yang dilakukan |
|---|---|
| `harmoni.work` tidak terbuka setelah PC menyala | Masuk dulu ke Windows, karena Docker baru berjalan setelah itu. Lalu pastikan Rancher Desktop terbuka |
| Mati sendiri malam hari | PC tertidur, atau Windows menyalakan ulang setelah pembaruan. Periksa setelan daya, lalu masuk lagi ke Windows |
| "Basis data di sini sudah berisi" | HARMONI pernah dijalankan di PC ini. Minta Claude memeriksa isinya sebelum memutuskan apa pun |
| "Paket tidak lengkap atau rusak" | Salin ulang folder dari Mac |
| "Docker tidak ditemukan" | Buka Rancher Desktop, tunggu sampai siap, lalu buka terminal baru |
| `EPERM` atau `symlink` saat build | Nyalakan Mode Pengembang di Setelan Windows, lalu ulangi |

**Kembali ke Mac.** Di PC jalankan perintah pertama, lalu di Mac perintah kedua:

```bash
node scripts/pindah.mjs lepas
```

```bash
node scripts/pindah.mjs sambung
```

Jangan menyambungkan alamatnya dari dua komputer sekaligus. Pengunjung akan terbagi ke dua basis data, dan datanya tampak hilang lalu muncul lagi.

## Yang belum terbukti

Tipe, uji unit, dan build diperiksa di Windows pada setiap perubahan, lewat GitHub. Pemulihan data dan sambungan alamat baru diuji di Mac, jadi tahap C di PC adalah yang pertama kalinya. Karena itu Mac dibiarkan utuh sampai semuanya terbukti berjalan.
