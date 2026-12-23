// Draf dari Lampiran B spesifikasi. Perlu ditinjau Klasbar sebelum dipakai di luar prototipe.
const P = "PMK 194/PMK.04/2016";
export const FAQ_AWAL = [
  ["Pengajuan", "Siapa yang bisa mengajukan PKSI?", "Importir yang memiliki nomor identitas untuk kegiatan kepabeanan. Barangnya tidak sedang diajukan dalam pemberitahuan pabean impor dan tidak sedang dalam proses keberatan atau banding.", `${P} Pasal 3 ayat (1) dan ayat (2)`],
  ["Pengajuan", "Apa yang perlu dilampirkan?", "Formulir permohonan dan data teknis yang membantu identifikasi barang, misalnya brosur, spesifikasi produk, alur produksi, MSDS, dan certificate of analysis.", `${P} Pasal 3 ayat (3) dan ayat (4)`],
  ["Pengajuan", "Bolehkah satu formulir untuk beberapa barang?", "Tidak. Satu formulir untuk satu barang.", `Catatan Lampiran huruf A ${P}`],
  ["Proses", "Berapa lama prosesnya?", "Paling lama 30 hari kerja setelah permohonan, atau data tambahan yang diminta, diterima lengkap.", `${P} Pasal 5 ayat (1)`, "Penjelasan soal uji lab menunggu keputusan nomor 1 di bagian 15 spesifikasi."],
  ["Proses", "Bagaimana bila diminta data tambahan?", "Sampaikan paling lama 14 hari kerja setelah tanggal surat permintaan. Bila tidak dipenuhi, permohonan ditolak.", `${P} Pasal 4 ayat (3) dan ayat (4)`],
  ["Hasil dan masa berlaku", "Berapa lama PKSI berlaku?", "Tiga tahun sejak ditetapkan, sepanjang barang yang diimpor sesuai dengan identifikasi di PKSI.", `${P} Pasal 6`],
  ["Hasil dan masa berlaku", "Bisakah PKSI dipakai perusahaan lain?", "Tidak. PKSI hanya berlaku bagi importir yang mengajukannya.", `${P} Pasal 10 huruf d`],
  ["Hasil dan masa berlaku", "Bagaimana bila tidak setuju dengan hasilnya?", "Ajukan peninjauan dengan bukti baru paling lama 30 hari setelah tanggal keputusan diterbitkan.", `${P} Pasal 7 ayat (1)`],
  ["Hasil dan masa berlaku", "Bagaimana memakai PKSI saat impor?", "Cantumkan nomor dan tanggal PKSI dalam pemberitahuan pabean impor, lalu lampirkan salinannya.", `${P} Pasal 8`],
  ["Hasil dan masa berlaku", "Kapan PKSI tidak berlaku lagi sebelum 3 tahun?", "Bila ketentuan klasifikasi berubah, barangnya berbeda, keputusannya diganti atau dibatalkan, atau dipakai importir lain.", `${P} Pasal 10`],
  ["Barang contoh", "Apakah barang contoh bisa diambil kembali?", "Bisa bila diminta kembali di formulir. Ambil paling lambat 30 hari setelah PKSI atau surat penolakan terbit.", `Lampiran huruf A dan huruf D ${P}`],
] as const;
