<p align="center"><img src="public/ikon/192.png" width="88" alt="Ikon HARMONI"></p>
<h1 align="center">HARMONI</h1>
<p align="center">Himpunan Arsip dan Monitoring Klasifikasi</p>
<p align="center">
  <a href="https://github.com/okiprakasa/HARMONI/actions/workflows/ci.yml"><img src="https://github.com/okiprakasa/HARMONI/actions/workflows/ci.yml/badge.svg?branch=main" alt="Hasil uji dan paket"></a>
  <a href="https://github.com/okiprakasa/HARMONI/actions/workflows/keamanan.yml"><img src="https://github.com/okiprakasa/HARMONI/actions/workflows/keamanan.yml/badge.svg?branch=main" alt="Hasil pemeriksaan keamanan"></a>
</p>

HARMONI melacak permohonan Penetapan Klasifikasi Sebelum Impor (PKSI) menurut PMK 194/PMK.04/2016, dan menyimpan pengetahuan klasifikasi barang supaya bisa dipelajari lagi. Aplikasinya dibuka lewat peramban dan bisa dipasang di HP Android dan iPhone.

## Tampilan

| Dasbor pimpinan | Lembar kajian di pustaka |
|---|---|
| ![Dasbor berisi jumlah berkas per tahap dan beban per pelaksana](docs/gambar/dasbor.webp) | ![Lembar kajian berisi pos yang dipilih dan tidak dipilih, beserta kajian serupa](docs/gambar/pustaka.webp) |

| Lacak permohonan | Berkas pelaksana | Posisi satu berkas |
|---|---|---|
| <img src="docs/gambar/hp-lacak.webp" width="250" alt="Halaman lacak di HP dengan isian ID Nadine dan kode verifikasi"> | <img src="docs/gambar/hp-berkas.webp" width="250" alt="Daftar berkas di HP dengan lingkaran sisa hari kerja"> | <img src="docs/gambar/hp-permohonan.webp" width="250" alt="Gambar tahap permohonan di HP dengan langkah berikutnya"> |

## Kegunaan

- **Pelacakan.** Pemohon memeriksa tahap permohonannya dengan ID Nadine dan kode verifikasi. Petugas PTSP mencarinya dari nama perusahaan, barang, atau nomor PKSI.
- **Hitungan hari kerja.** Libur nasional dan cuti bersama tidak dihitung, dan pegawai diingatkan saat batas mendekat.
- **Sedikit mengetik.** Satu halaman naskah Nadine bisa ditempel sekaligus, dan formulir atau surat yang dijatuhkan ke layar dibaca untuk mengisi datanya. Isian otomatis selalu diperiksa sebelum disimpan.
- **Tanya analis.** Pertanyaan dari PTSP masuk ke analis yang piket, dan jawabannya bisa dijadikan FAQ.
- **Akun importir.** Importir melihat permohonannya sendiri, mengunggah data yang diminta, dan mengunduh PKSI.
- **Topik.** Naskah Nadine di luar PKSI dikumpulkan menurut tagnya, disusun menurut waktu, dan dilengkapi tindak lanjut bertenggat. Hanya terlihat pemiliknya, kecuali dibagikan.
- **Pustaka.** Kajian mencatat pos yang dipilih dan tidak dipilih beserta alasannya. Kajian serupa ditampilkan dengan alasan kemiripannya.

Gambaran sistem, pihak yang memakai, dan alur kerjanya ada di [docs/SISTEM.md](docs/SISTEM.md).

## Mencoba di komputer sendiri

Butuh Git, Docker, dan Node.js 24 atau yang lebih baru. Di Mac, Docker bisa dipasang dengan `brew install colima docker docker-compose docker-buildx`, lalu `colima start --memory 6`.

```bash
git clone https://github.com/okiprakasa/HARMONI.git
cd HARMONI
npm ci
npm run siapkan
docker compose --profile lengkap up -d --build
```

1. Buka http://localhost:3000 dan pilih **Masuk**.
2. Isi salah satu email contoh di bawah ini.
3. Ambil kode masuknya di kotak email uji, http://localhost:8025.

| Akun contoh | Peran |
|---|---|
| `tu@contoh.go.id` | Mendaftarkan permohonan |
| `pelaksana1@contoh.go.id` | Meneliti dan memperbarui status |
| `kasi1@contoh.go.id` | Membagi dan mereviu berkas |
| `kasubdit@contoh.go.id`, `direktur@contoh.go.id` | Melihat dasbor |
| `ptsp@contoh.go.id` | Mencari status dan bertanya ke analis |
| `admin@contoh.go.id` | Mengatur pengguna, hari libur, dan kebijakan |
| `importir1@perusahaan.contoh`, `importir2@perusahaan.contoh` | Melihat permohonan perusahaannya |

## Mengembangkan

Dibangun dengan Next.js, TypeScript, PostgreSQL, Prisma, dan pg-boss.

```bash
docker compose up -d
npx prisma generate
npm run migrasi
npm run data-contoh
npm run dev
```

| Perintah | Kegunaan |
|---|---|
| `npm run tipe` | Pemeriksaan tipe |
| `npm run uji` | Uji unit: angka wajib hari kerja, pembaca naskah, dan penyaring sebelum mengunggah |
| `npm run build` lalu `npm run uji:alur` | Uji alur di ukuran komputer, Android, dan iPhone, dibagi tiga bagian yang berjalan bersamaan. Setiap putaran membuat basis data `harmoni_uji_*` baru |
| `npm run build` lalu `npm run uji:e2e` | Uji yang sama tanpa dibagi, cocok untuk menjalankan satu berkas uji |
| `node scripts/kirim.mjs -m "Judul" -- berkas` | Menjalankan semua pemeriksaan, commit, push ke `main`, lalu menunggu hasil GitHub |

Pembacaan arsip butuh `pdftotext`, `pdftoppm`, dan Tesseract. Di Mac: `brew install poppler tesseract tesseract-lang`. Paket Docker sudah memuatnya.

Setiap perubahan di GitHub menjalankan uji unit, uji alur, `npm audit`, CodeQL, pemindaian rahasia, dan Trivy. Cabang `main` yang lulus menghasilkan paket di GitHub Container Registry.

## Memindahkan ke komputer lain

Komputer baru butuh Git, Docker, dan Node.js seperti di atas.

1. Di komputer lama, lepas alamatnya lalu buat paket pindahan. Paketnya tersimpan di folder `Pindahan-HARMONI` di folder pengguna.

   ```bash
   node scripts/pindah.mjs lepas
   node scripts/pindah.mjs kemas
   ```

2. Salin folder itu ke folder pengguna di komputer baru dengan AirDrop atau flashdisk. Isinya kunci, jadi jangan dikirim lewat chat atau email.
3. Di komputer baru, pasang lalu sambungkan alamatnya.

   ```bash
   git clone https://github.com/okiprakasa/HARMONI.git
   cd HARMONI
   npm ci
   node scripts/pindah.mjs pasang
   node scripts/pindah.mjs sambung
   ```

4. Setelah semuanya berjalan, hapus folder `Pindahan-HARMONI` di kedua komputer. Alamatnya hanya boleh tersambung dari satu komputer, supaya data tidak terbagi dua.

## Memasang di server

Server resmi memakai susunan yang berbeda dari prototipe. Langkah lengkapnya, termasuk HTTPS, cadangan, uji pulih, dan pembaruan, ada di [server/PANDUAN.md](server/PANDUAN.md).

## Keamanan data

- Hak akses diperiksa di server pada setiap permintaan, dan perubahan penting tercatat di log audit.
- Berkas yang diunggah dipindai antivirus dan tidak punya tautan publik.
- Isi dokumen tidak dikirim ke layanan luar. Notifikasi hanya berisi kalimat umum.
- Bila menemukan celah keamanan, hubungi pemilik repositori secara langsung. Jangan menulis rinciannya di Issues, karena terbuka untuk umum.
