import type { NamaIkon } from "@/komponen/ikon";
import type { Peran } from "@/lib/generated/prisma/enums";
import type { Tahap } from "@/lib/status";

/** Letak setiap tahap di gambar alur. Uji lab dan permintaan data adalah cabang, bukan langkah wajib. */
export const PETAK = [
  { nama: "Diterima", ikon: "surat" }, { nama: "Penelitian", ikon: "teliti" }, { nama: "Persetujuan", ikon: "setuju" }, { nama: "Selesai", ikon: "selesai" },
] as const;
export const LETAK: Record<Tahap, { petak: number; cabang?: "lab" | "data" }> = {
  diterima: { petak: 0 }, penelitian: { petak: 1 }, menunggu_data: { petak: 1, cabang: "data" }, uji_laboratorium: { petak: 1, cabang: "lab" }, penyelesaian: { petak: 2 }, terbit: { petak: 3 }, ditolak: { petak: 3 },
};
export const CERITA: { tahap: Tahap; nama: string; ikon: NamaIkon; teks: string }[] = [
  { tahap: "diterima", nama: "Diterima", ikon: "surat", teks: "TU mendaftarkan permohonan. Pemohon menerima kode untuk melacaknya." },
  { tahap: "penelitian", nama: "Penelitian", ikon: "teliti", teks: "Kasi membagikan berkas, lalu pelaksana memeriksa dan menyusun kajian. Yang dihitung hanya hari kerja." },
  { tahap: "uji_laboratorium", nama: "Uji lab, bila perlu", ikon: "lab", teks: "Barang contoh diuji di laboratorium. Selama di lab, waktunya tidak dihitung." },
  { tahap: "menunggu_data", nama: "Tambah data, bila perlu", ikon: "jeda", teks: "Pemohon diminta melengkapi data. Hitungan berhenti sampai datanya lengkap." },
  { tahap: "penyelesaian", nama: "Persetujuan", ikon: "setuju", teks: "Hasil kajian naik ke Kasi, Kasubdit, lalu Direktur." },
  { tahap: "terbit", nama: "Selesai", ikon: "selesai", teks: "PKSI terbit atau permohonan ditolak. Pemohon langsung diberi tahu." },
];

type Langkah = { ikon: NamaIkon; judul: string; teks: string; ke?: string };
/** Langkah harian tiap peran, dari yang pertama dikerjakan. */
export const PANDUAN: Record<Peran | "publik", Langkah[]> = {
  publik: [
    { ikon: "surat", judul: "Siapkan dua hal", teks: "ID Nadine permohonan dan kode verifikasi 6 karakter. Keduanya ada di email pendaftaran." },
    { ikon: "lacak", judul: "Lacak permohonan", teks: "Isi keduanya di halaman Lacak. Tahap terakhir langsung tampil.", ke: "/" },
    { ikon: "tanya", judul: "Masih ada pertanyaan", teks: "Buka FAQ, atau hubungi petugas PTSP bila kode Anda hilang.", ke: "/faq" },
  ],
  tu: [
    { ikon: "daftar", judul: "Daftarkan permohonan", teks: "Tempel dari Nadine atau pilih berkas permohonannya, dan isian terisi sendiri. Beberapa permohonan boleh ditempel sekaligus, lalu didaftarkan satu per satu.", ke: "/permohonan/baru" },
    { ikon: "surat", judul: "Catat disposisi", teks: "Salin tabel Tindak Lanjut Naskah Dinas di Nadine, lalu tempel. Tanggal, seksi, dan pelaksananya tercatat sekaligus. Di iPhone, ketuk juga tulisan kecil Tempel yang muncul.", ke: "/cari" },
    { ikon: "berkas", judul: "Catat hardcopy dan barang contoh", teks: "Tombolnya ada di rincian permohonan, bagian Data pokok dan Barang contoh." },
    { ikon: "importir", judul: "Periksa akun dan unggahan importir", teks: "Cocokkan nomor identitas, lalu setujui akunnya.", ke: "/importir" },
  ],
  pelaksana: [
    { ikon: "berkas", judul: "Buka Berkas saya", teks: "Yang paling mendesak ada di atas. Lingkaran menunjukkan sisa hari kerja.", ke: "/berkas" },
    { ikon: "selesai", judul: "Ketuk langkah berikutnya", teks: "Tombol di setiap berkas sudah berisi langkah yang paling lazim. Salah ketuk bisa diurungkan." },
    { ikon: "pilih", judul: "Banyak berkas sekaligus", teks: "Ketuk Pilih beberapa, tandai berkasnya, lalu pindahkan statusnya bersama-sama." },
    { ikon: "isi", judul: "Tidak perlu mengetik nomor surat", teks: "Blok satu halaman daftar di Nadine lalu salin. Di Berkas saya, tekan Ctrl+V (Mac: Cmd+V) atau ketuk Tempel dari Nadine. Yang bukan PKSI dilewati. Di iPhone, ketuk juga tulisan kecil Tempel yang muncul." },
    { ikon: "surat", judul: "Jatuhkan berkas suratnya", teks: "Surat, ND, SHPIB, atau PKSI yang dijatuhkan ke Berkas saya dibaca, dicocokkan, dan ikut tersimpan. Nomor PKSI hanya tertulis di berkasnya, tidak di daftar Nadine." },
    { ikon: "pilih", judul: "Kumpulkan urusan lain per topik", teks: "Saring daftar di Nadine dengan satu tag, salin, lalu tempel di Topik. Undangan, perubahan jadwal, hasil rapat, dan tindak lanjutnya tersusun menurut waktu.", ke: "/topik" },
    { ikon: "lab", judul: "Barang diuji di lab", teks: "Catat uji lab saat ND dikirim. Hitungan berhenti, lalu berjalan lagi setelah hasil lab dicatat." },
    { ikon: "pustaka", judul: "Cari kajian serupa", teks: "Pustaka menyimpan kajian lama yang bisa dijadikan pembanding.", ke: "/pustaka" },
  ],
  kasi: [
    { ikon: "orang", judul: "Bagikan berkas", teks: "Ketuk Pilih beberapa, tandai berkasnya, lalu bagikan sekaligus. Bisa juga dibagi rata otomatis.", ke: "/berkas" },
    { ikon: "setuju", judul: "Reviu hasil kajian", teks: "Berkas yang naik muncul di daftar. Teruskan ke Direktur atau kembalikan dengan catatan." },
    { ikon: "dasbor", judul: "Pantau batas waktu", teks: "Dasbor menampilkan berkas yang mendekati dan melewati batas.", ke: "/dasbor" },
    { ikon: "pilih", judul: "Kumpulkan urusan lain per topik", teks: "Naskah Nadine selain PKSI ditempel di Topik menurut tagnya. Topiknya hanya terlihat oleh Anda, kecuali dibagikan.", ke: "/topik" },
    { ikon: "tanya", judul: "Setujui jawaban", teks: "Usulan FAQ dan ringkasan menunggu persetujuan Anda.", ke: "/faq/kelola" },
  ],
  kasubdit: [
    { ikon: "dasbor", judul: "Lihat dasbor", teks: "Jumlah berkas per tahap, beban pelaksana, dan yang paling mendesak.", ke: "/dasbor" },
    { ikon: "cari", judul: "Cari satu permohonan", teks: "Cukup ketik ID Nadine, perusahaan, atau nama barang.", ke: "/cari" },
  ],
  direktur: [
    { ikon: "dasbor", judul: "Lihat dasbor", teks: "Jumlah berkas per tahap dan yang paling mendesak.", ke: "/dasbor" },
    { ikon: "cari", judul: "Cari satu permohonan", teks: "Cukup ketik ID Nadine, perusahaan, atau nama barang.", ke: "/cari" },
  ],
  ptsp: [
    { ikon: "cari", judul: "Cari permohonan", teks: "Ketik ID Nadine, perusahaan, barang, atau nomor PKSI. Hasil muncul saat mengetik.", ke: "/cari" },
    { ikon: "surat", judul: "Tanya analis", teks: "Belum menemukan jawabannya? Kirim pertanyaan ke petugas piket.", ke: "/tiket" },
    { ikon: "lacak", judul: "Kode pemohon hilang", teks: "Buka permohonannya, lalu buat kode verifikasi baru." },
  ],
  admin: [
    { ikon: "orang", judul: "Tambah pegawai", teks: "Tempel daftar nama dan email sekaligus, tidak perlu satu per satu.", ke: "/pengaturan/pengguna" },
    { ikon: "jam", judul: "Periksa hari libur", teks: "Libur 2026 dan 2027 sudah terisi dari SKB 3 Menteri. Cocokkan, lalu tandai lengkap.", ke: "/pengaturan/libur" },
    { ikon: "riwayat", judul: "Lihat log audit", teks: "Setiap perubahan penting tercatat beserta pelakunya.", ke: "/pengaturan/audit" },
  ],
  importir: [
    { ikon: "berkas", judul: "Lihat permohonan Anda", teks: "Semua permohonan perusahaan Anda ada di satu daftar.", ke: "/saya" },
    { ikon: "isi", judul: "Kirim data tambahan", teks: "Bila diminta, tombol unggah muncul di rincian permohonannya." },
    { ikon: "selesai", judul: "Unduh PKSI", teks: "Berkas keputusan bisa diunduh setelah PKSI terbit." },
  ],
};

/** Bantuan singkat per layar. Awalan yang paling panjang yang dipakai. */
export const BANTUAN: [string, string, string[]][] = [
  ["/", "Melacak permohonan", ["Isi ID Nadine dan kode verifikasi dari email pendaftaran.", "Ketuk Lacak permohonan. Titik emas menandai posisi sekarang."]],
  ["/berkas", "Daftar berkas", ["Berkas paling mendesak ada di atas.", "Lingkaran berisi sisa hari kerja. Sabtu, Minggu, hari libur, dan waktu di lab tidak dihitung.", "Tombol di setiap berkas adalah langkah berikutnya. Salah ketuk bisa diurungkan.", "Tempel dari Nadine mengisi nomor dan tanggal beberapa berkas sekaligus. Yang bertanda Lengkap tinggal disimpan.", "Berkas surat bisa dijatuhkan di halaman ini, atau dipilih dari jendela Tempel dari Nadine.", "Pilih beberapa memindahkan status banyak berkas bersama-sama."]],
  ["/topik", "Topik", ["Di Nadine, saring daftar dengan tagnya, blok kartunya, lalu salin. Tekan Ctrl+V di sini, atau ketuk Tempel dari Nadine.", "Centang tag yang mau dijadikan topik. Naskah yang sama tidak tercatat dua kali.", "Buka topiknya, lalu geser laci untuk melihat naskah menurut waktu.", "Baca isi surat mencari tindak lanjut dan surat yang dirujuk. Suratnya tidak disimpan.", "Jangan memakai naskah rahasia atau terbatas. Yang bertanda dibuang sendiri, tetapi gemboknya tidak selalu ikut tersalin."]],
  ["/permohonan", "Rincian permohonan", ["Gambar di atas menunjukkan posisi berkas sekarang. Geser untuk memutarnya.", "Tombol biru adalah langkah berikutnya. Tombol lain dipakai bila ada uji lab, permintaan data, atau penolakan.", "Nomor surat salah ketik bisa diperbaiki dari garis jejak."]],
  ["/permohonan/baru", "Mendaftarkan permohonan", ["Tempel dari Nadine, atau pilih berkas permohonannya, supaya isian terisi sendiri.", "Periksa isian yang ditandai kuning, lalu simpan.", "Hanya empat isian yang wajib. Yang belum diisi tertulis di bilah bawah, dan bisa diketuk."]],
  ["/cari", "Mencari", ["Ketik ID Nadine, perusahaan, barang, atau nomor PKSI.", "Hasil muncul saat Anda mengetik."]],
  ["/pustaka", "Pustaka", ["Cari kajian lama dari bahan, fungsi, atau pos tarif.", "Buka satu lembar untuk melihat kajian yang serupa dan alasannya."]],
  ["/dasbor", "Dasbor", ["Angka merah berarti lewat batas, kuning berarti mendekati batas.", "Ketuk nama barang untuk membuka berkasnya."]],
  ["/tiket", "Tanya analis", ["Pertanyaan PTSP masuk ke petugas piket hari itu.", "Jawaban yang sering ditanyakan bisa diajukan menjadi FAQ."]],
  ["/pengaturan", "Pengaturan", ["Setiap perubahan mencatat tanggal berlaku dan dasar tertulisnya.", "Pegawai dan hari libur bisa ditempel banyak baris sekaligus."]],
  ["/importir", "Akun importir", ["Cocokkan nomor identitas sebelum menyetujui akun.", "Unggahan yang belum dicatat di Nadine ada di halaman ini."]],
  ["/saya", "Permohonan perusahaan", ["Buka satu permohonan untuk melihat tahapnya.", "Bila data tambahan diminta, tombol unggah muncul di sana."]],
  ["/akun", "Akun", ["Aktifkan notifikasi supaya perubahan langsung sampai ke HP.", "Pasang authenticator supaya akun tetap aman walaupun email Anda dibobol. Simpan kode cadangannya di luar HP.", "HP hilang? Pilih Keluar dari semua perangkat, lalu pasang ulang authenticator di HP baru."]],
  ["/ketentuan", "Ketentuan dan privasi", ["Bagian Ringkasnya memuat hal yang paling penting.", "Bagian Privasi menjelaskan data yang disimpan, siapa yang melihatnya, dan hak Anda."]],
  ["/faq", "FAQ", ["Ketik kata kunci atau buka salah satu topik.", "Setiap jawaban mencantumkan dasar aturannya."]],
];
