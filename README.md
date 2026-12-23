# HARMONI

Himpunan Arsip dan Monitoring Klasifikasi: pelacakan permohonan Penetapan Klasifikasi Sebelum Impor (PKSI) menurut PMK 194/PMK.04/2016.

Ini prototipe. Semua data di repositori ini fiktif. Jangan memasukkan data atau dokumen asli.

## Menjalankan di komputer sendiri

Butuh Docker (di Mac: `brew install colima docker docker-compose docker-buildx`, lalu `colima start --memory 6`) dan Node.js 24.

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
| `npm run uji` | Uji hitungan hari kerja, termasuk angka wajib |
| `npm run build` lalu `npm run uji:e2e` | Uji alur di ukuran komputer, Android, dan iPhone. Setiap putaran membuat basis data `harmoni_uji_*` baru |
| `npm run build` lalu `npm run uji:alur` | Uji yang sama, dibagi tiga bagian yang berjalan bersamaan sehingga lebih cepat |
| `npm run tipe` | Pemeriksaan tipe |

Pembacaan arsip butuh `pdftotext`, `pdftoppm`, dan Tesseract (di Mac: `brew install poppler tesseract tesseract-lang`). Paket Docker sudah memuatnya.

## Pemeriksaan otomatis

Setiap perubahan di GitHub menjalankan uji unit, uji alur, `npm audit`, CodeQL, pemindaian rahasia, dan Trivy. Cabang `main` yang lulus menghasilkan paket di GitHub Container Registry.

## Sebelum dipasang di server

- Isi `.env` dengan kunci baru, sandi basis data, dan SMTP resmi. `KUNCI_RAHASIA` yang hilang membuat NPWP tersimpan tidak bisa dibaca.
- Pasang di belakang satu proksi HTTPS yang menulis `X-Forwarded-For`, karena batas percobaan memakai alamat terakhir di sana.
