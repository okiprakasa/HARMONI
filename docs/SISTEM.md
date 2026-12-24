# Sistem HARMONI

HARMONI membantu melacak permohonan Penetapan Klasifikasi Sebelum Impor (PKSI) dan menyimpan pengetahuan klasifikasi barang. Dokumen resmi dan tanda tangan elektronik tetap di Nadine, Amoeba, dan CEISA.

![Arsitektur sistem HARMONI](arsitektur.svg)

Versi yang bisa disunting: [arsitektur.pptx](arsitektur.pptx).

## Keadaan sekarang

- Ketiga tahap sudah dibangun: pelacakan dan FAQ, tanya analis dan akun importir, serta pustaka pengetahuan.
- Masih prototipe dengan data fiktif. Data asli baru boleh masuk setelah aplikasi berada di server resmi dan diperiksa Unit TI.
- Telegram dan AI lokal sudah tersedia, tetapi mati sejak awal.

## Yang memakai

| Pihak | Kegunaan |
|---|---|
| TU | Mendaftarkan permohonan, mencatat berkas fisik dan barang contoh |
| Pelaksana | Memperbarui status, mengunggah dokumen, menulis kajian, menjawab tiket, mengumpulkan naskah lain per topik |
| Kasi, Kasubdit, Direktur | Membagi berkas, menyetujui, melihat dasbor |
| Petugas PTSP | Mencari status, membaca FAQ dan ringkasan, membuat tiket |
| Importir | Melihat permohonannya sendiri, mengunggah data yang diminta, mengunduh PKSI |
| Publik | Melacak satu permohonan dengan ID Nadine dan kode verifikasi |

## Perjalanan satu permohonan

1. TU menempel naskah dari Nadine. Aplikasi mengisi formulirnya, TU memeriksa lalu menyimpan.
2. Pemohon menerima kode verifikasi lewat email.
3. Kasi membagikan berkas ke pelaksana, lalu pelaksana memindahkan statusnya sampai keputusan terbit atau ditolak. Uji lab dan permintaan data hanya muncul bila memang terjadi, dan penolakan bisa dicatat langsung selama penelitian.
4. Aplikasi menghitung hari kerja dan mengingatkan pegawai saat batas mendekat.
5. Hasilnya bisa menjadi lembar kajian di pustaka, lengkap dengan pos yang tidak dipilih dan alasannya.

## Topik di luar permohonan

Naskah Nadine yang bukan permohonan PKSI, misalnya undangan, hasil rapat, dan permintaan masukan, dikumpulkan menurut tagnya. Aplikasi menggabungkan naskah yang sama, menandai undangan yang jadwalnya berubah, dan mengusulkan tindak lanjut dari isi surat. Yang disimpan hanya kepala naskah dan tindak lanjutnya. Naskah bertanda rahasia atau terbatas dibuang. Topik hanya terlihat pemiliknya, kecuali dibagikan ke Klasbar.

## Bagian aplikasi

| Bagian | Isi |
|---|---|
| `app`, `komponen` | Layar dan alamat API |
| `lib/layanan` | Aturan bisnis dan hak akses |
| `lib/hari-kerja` | Satu-satunya tempat hitungan hari kerja |
| `lib/pustaka` | Pembaca naskah, pengenal tag, nilai kemiripan |
| `lib/pekerjaan.ts` | Antrean kabar, pemindaian berkas, pemeriksaan harian |
| `prisma` | Susunan data dan data contoh fiktif |
| `server` | Pemasangan, cadangan, dan pemulihan di server resmi |

## Penjagaan

- Hak akses diperiksa di server pada setiap permintaan, dan perubahan penting tercatat di log audit.
- NPWP disimpan terenkripsi. Setiap unggahan dipindai antivirus dan tidak punya tautan publik.
- Notifikasi hanya berisi kalimat umum. Isi dokumen tidak dikirim ke layanan luar.
- Setiap perubahan diuji di komputer dan di GitHub. Hanya `main` yang lulus yang menghasilkan paket Docker.
