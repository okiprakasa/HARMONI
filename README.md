# HARMONI

Himpunan Arsip dan Monitoring Klasifikasi: pelacakan permohonan Penetapan Klasifikasi Sebelum Impor (PKSI) menurut PMK 194/PMK.04/2016.

Ini prototipe. Semua data di repositori ini fiktif. Jangan memasukkan data atau dokumen asli.

Gambaran sistemnya ada di [docs/SISTEM.md](docs/SISTEM.md).

## Menjalankan di komputer sendiri

Butuh Docker (di Mac: `brew install colima docker docker-compose docker-buildx`, lalu `colima start --memory 6`) dan Node.js 24 atau yang lebih baru.

```bash
npm ci
npm run siapkan
docker compose --profile lengkap up -d --build
```

Buka http://localhost:3000. Kode masuk dan email pemohon muncul di kotak email uji, http://localhost:8025.

Akun contoh: `tu`, `pelaksana1`, `kasi1`, `kasubdit`, `direktur`, `ptsp`, `admin`, semuanya `@contoh.go.id`. Akun importir: `importir1` dan `importir2` `@perusahaan.contoh`.

## Mengembangkan

```bash
docker compose up -d
npx prisma generate
npm run migrasi
npm run data-contoh
npm run dev
```

| Perintah | Kegunaan |
|---|---|
| `npm run uji` | Uji unit: angka wajib hari kerja, pembaca naskah, dan penyaring sebelum mengunggah |
| `npm run build` lalu `npm run uji:e2e` | Uji alur di ukuran komputer, Android, dan iPhone. Setiap putaran membuat basis data `harmoni_uji_*` baru |
| `npm run build` lalu `npm run uji:alur` | Uji yang sama, dibagi tiga bagian yang berjalan bersamaan sehingga lebih cepat |
| `npm run tipe` | Pemeriksaan tipe |
| `node scripts/kirim.mjs -m "Judul" -- berkas` | Menjalankan semua pemeriksaan, commit, push ke `main`, lalu menunggu hasil GitHub |

Pembacaan arsip butuh `pdftotext`, `pdftoppm`, dan Tesseract (di Mac: `brew install poppler tesseract tesseract-lang`). Paket Docker sudah memuatnya.

## Pemeriksaan otomatis

Setiap perubahan di GitHub menjalankan uji unit, uji alur, `npm audit`, CodeQL, pemindaian rahasia, dan Trivy. Cabang `main` yang lulus menghasilkan paket di GitHub Container Registry.

## Memasang di server

Prototipe dan server resmi memakai susunan yang berbeda. Langkah lengkapnya, termasuk proksi HTTPS, cadangan, uji pulih, dan pembaruan, ada di [server/PANDUAN.md](server/PANDUAN.md).
