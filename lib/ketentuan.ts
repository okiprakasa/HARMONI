import { KOLOM, type Kolom, type Pengaturan, type Pihak } from "./pengaturan";

/** Ubah tanggal ini setiap kali isi naskahnya berubah. Perubahan penting diumumkan dulu sebelum berlaku. */
export const BERLAKU = "2026-12-25";

type Butir = { judul: string; teks: string[] };
export type Bagian = { id: string; judul: string; butir: Butir[]; data?: [string, string][] };
export type Keadaan = { masuk: Pick<Pengaturan["masuk"], "otp_menit" | "sesi_jam">; kolom: Pengaturan["kolom_tampil"]; prototipe: boolean };

/** Mengikuti pengaturan kolom yang berlaku, supaya naskah tidak pernah berbeda dengan yang benar-benar tampil. */
export function yangTerlihat(kolom: Pengaturan["kolom_tampil"], pihak: Pihak): string {
  const nama = (k: Kolom) => (k === "dokumen" && pihak === "importir" ? "berkas keputusannya (PKSI atau surat penolakan)" : KOLOM[k].replace(/^[A-Z](?=[a-z])/, (h) => h.toLowerCase()));
  const lain = (Object.keys(KOLOM) as Kolom[]).filter((k) => kolom[pihak][k]).map(nama);
  return lain.length ? `${["tahap", "tanggal", "keterangan", ...lain.slice(0, -1)].join(", ")}, serta ${lain.at(-1)}` : "tahap, tanggal, dan keterangannya saja";
}

export const ringkasan = [
  "HARMONI membantu melacak permohonan PKSI. Yang berlaku tetap surat dan keputusan resminya.",
  "FAQ dan ringkasan klasifikasi adalah penjelasan umum, bukan penetapan klasifikasi untuk barang Anda.",
  "Data dipakai untuk melayani permohonan dan tugas klasifikasi, termasuk sebagai rujukan analis. Tidak dijual, tidak untuk iklan, dan tidak dilacak pihak lain.",
  "Jangan berikan kode masuk atau kode verifikasi kepada orang yang tidak berhak.",
];

export function susunKetentuan({ masuk, kolom, prototipe }: Keadaan): Bagian[] {
  return [
    {
      id: "penafian", judul: "Penafian",
      butir: [
        { judul: "Bukan pengganti dokumen resmi", teks: ["Permohonan, surat, dan keputusan resmi tetap diproses di sistem persuratan dan kepabeanan yang berlaku. Bila isi HARMONI berbeda dengan surat atau keputusan resmi, yang berlaku adalah surat atau keputusan itu."] },
        { judul: "Status bersifat informasi", teks: ["Tahap dan tanggal dicatat oleh petugas, sehingga bisa terlambat atau perlu diperbaiki. Tahap yang tampil bukan janji hasil, bukan janji waktu selesai, dan bukan bukti bahwa permohonan akan disetujui."] },
        { judul: "FAQ dan ringkasan bukan penetapan", teks: ["Isinya penjelasan umum dan contoh. Klasifikasi bergantung pada keadaan tiap barang, jadi jawaban untuk satu barang tidak otomatis berlaku untuk barang lain. Kepastian sebelum impor diperoleh dengan mengajukan PKSI. PKSI pun hanya berlaku bagi importir yang memperolehnya dan untuk barang yang sesuai (PMK 194/PMK.04/2016 Pasal 6 dan Pasal 10).", "Kebenaran pemberitahuan pabean tetap menjadi tanggung jawab pihak yang memberitahukannya."] },
        { judul: "Peraturan bisa berubah", teks: ["Setiap jawaban FAQ mencantumkan dasar dan tanggal mutakhirnya. Cocokkan dengan peraturan terbaru sebelum mengambil keputusan."] },
        { judul: "Layanan bisa terganggu", teks: ["HARMONI bisa berhenti sementara karena perawatan atau gangguan. Notifikasi dan email bisa terlambat atau tidak sampai. Tenggat dalam surat resmi tetap berjalan walaupun kabarnya belum Anda terima."] },
      ],
    },
    {
      id: "penggunaan", judul: "Ketentuan penggunaan",
      butir: [
        { judul: "Akun dan kode", teks: [`Satu akun untuk satu orang. Kode masuk berlaku ${masuk.otp_menit} menit dan tidak boleh diberikan kepada siapa pun, termasuk orang yang mengaku petugas. Kode verifikasi permohonan hanya untuk pemohon dan orang yang ia percaya, karena siapa pun yang memegangnya bisa melihat tahap permohonan itu.`, "Bila perangkat hilang, pilih Keluar dari semua perangkat di halaman Akun. Bila memakai authenticator, simpan kode cadangannya di luar HP dan jangan diberikan kepada siapa pun. Bila kode verifikasi tersebar, minta kode baru kepada petugas PTSP."] },
        { judul: "Data yang Anda kirim", teks: ["Isilah data yang benar dan unggah hanya berkas yang diminta. Pastikan Anda berhak mengirimkannya, terutama bila memuat rahasia dagang atau data pribadi orang lain."] },
        { judul: "Yang tidak boleh dilakukan", teks: ["Menebak ID atau kode, membuka data yang bukan hak Anda, memakai akun orang lain, mengunggah berkas berbahaya, mengambil data secara otomatis dalam jumlah besar, atau mengganggu kerja aplikasi."] },
        { judul: "Khusus pegawai", teks: ["Data di HARMONI hanya untuk tugas kedinasan. Jangan menyalin atau menyebarkannya ke luar keperluan tugas, dan jangan memasukkan naskah rahasia atau terbatas ke menu Topik. Kewajiban menjaga rahasia jabatan tetap berlaku."] },
        { judul: "Bila dilanggar", teks: ["Akun bisa dinonaktifkan, dan pelanggaran hukum bisa ditindaklanjuti sesuai peraturan di Indonesia."] },
      ],
    },
    {
      id: "privasi", judul: "Privasi dan penggunaan data",
      data: [
        ["Pemohon", "Nama perusahaan, alamat, telepon, email, NPWP, dan nomor identitas kepabeanan. Dipakai untuk mengenali pemohon dan mengirim kabar."],
        ["Permohonan", "Data barang, surat, dokumen, hasil uji, dan riwayat tahap. Dipakai untuk meneliti dan menyelesaikan permohonan. Kajiannya bisa menjadi bahan rujukan analis."],
        ["Akun importir", "Nama, email, perusahaan, dan nomor identitas kepabeanan. Dipakai untuk mencocokkan perusahaan sebelum akun aktif."],
        ["Akun pegawai", "Nama, email dinas, peran, dan seksi. Dipakai untuk membagi tugas dan hak akses."],
        ["Pertanyaan", "Isi pertanyaan dan jawaban di Tanya analis beserta nama penulisnya. Jawabannya bisa dijadikan FAQ setelah disetujui."],
        ["Bahan kerja analis", "Kajian, catatan, rujukan, kepala naskah di Topik beserta tindak lanjutnya, dan teks hasil baca dokumen untuk pencarian."],
        ["Catatan keamanan", "Waktu masuk, unduhan, dan perubahan penting beserta pelakunya, serta alamat jaringan (IP) untuk membatasi percobaan menebak kode."],
        ["Authenticator", "Kunci untuk mencocokkan kode dari aplikasi di HP Anda, bila Anda memasangnya. Disimpan terenkripsi dan dihapus saat dimatikan."],
        ["Notifikasi", "Alamat teknis untuk mengirim notifikasi ke HP atau komputer Anda, dan sambungan Telegram bila Anda menghubungkannya sendiri."],
      ],
      butir: [
        { judul: "Dasar penggunaan", teks: ["Data permohonan diolah untuk menjalankan pelayanan dan kewenangan penetapan klasifikasi menurut PMK 194/PMK.04/2016. Dasarnya UU Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi Pasal 20 ayat (2) huruf e, yaitu pelayanan publik dan pelaksanaan kewenangan. Notifikasi HP dan Telegram hanya dipakai bila Anda mengaktifkannya, dan bisa dimatikan kapan saja di halaman Akun."] },
        { judul: "Siapa yang bisa melihat", teks: ["Pegawai yang menangani, mengawasi, atau mengelola layanan ini melihat data sesuai perannya.", `Petugas PTSP melihat ${yangTerlihat(kolom, "ptsp")}.`, `Akun importir melihat permohonan perusahaannya sendiri: ${yangTerlihat(kolom, "importir")}. Rekan dengan akun di perusahaan yang sama melihat daftar permohonan yang sama. Berkas yang diunggah lewat akun hanya bisa dibuka oleh pengunggahnya dan pegawai yang berhak.`, `Orang yang melacak dengan ID dan kode verifikasi melihat ${yangTerlihat(kolom, "publik")}.`] },
        { judul: "Pihak lain", teks: ["Data tidak dijual dan tidak dipakai untuk iklan. HARMONI tidak memakai pelacak pengunjung, dan isi dokumen tidak dikirim ke layanan kecerdasan buatan di luar jaringan server sendiri.", "Email, notifikasi HP, dan Telegram melewati penyedia layanannya masing-masing. Karena itu pesannya hanya berisi kalimat umum, nomor permohonan, atau kode. Nama barang, pos tarif, dan dokumen tidak ikut dikirim.", "Data bisa diberikan kepada pihak yang berwenang bila diwajibkan peraturan.", ...(prototipe ? ["Selama uji coba, sambungan ke alamat ini melewati jaringan Cloudflare. Salinan kode masuk akun contoh bisa dikirim ke Gmail pengembang, karena alamat akun contoh fiktif. Kode untuk alamat email lain tidak disalin."] : [])] },
        { judul: "Cookie dan simpanan di perangkat", teks: [`Hanya yang diperlukan supaya aplikasi berjalan: tanda masuk yang berlaku ${masuk.sesi_jam} jam, catatan bahwa perangkat ini yang meminta kode (1 jam), dan catatan bahwa perangkat ini pernah dipakai masuk (180 hari). Peramban juga mengingat kata pencarian terakhir sampai tabnya ditutup atau Anda keluar, dan tanda bahwa ajakan panduan sudah ditutup. Tidak ada cookie iklan.`] },
        { judul: "Berapa lama disimpan", teks: ["Kode masuk dan alamat jaringan dihapus otomatis dalam satu sampai dua hari. Tanda masuk dihapus setelah habis masa berlakunya. Isi pesan dikosongkan setelah terkirim.", "Permohonan, dokumen, pengajuan akun, dan catatan perubahan tidak dihapus dari aplikasi, karena menjadi arsip layanan. Permohonan yang keliru dibatalkan dan pembatalannya tercatat. Data yang sudah dihapus bisa tertinggal sementara di cadangan."] },
        { judul: "Cara data dijaga", teks: ["Hak akses diperiksa pada setiap permintaan. Isian NPWP disimpan terenkripsi, sedangkan NPWP yang tertulis di dalam berkas tersimpan bersama berkasnya. Kode verifikasi dan kode cadangan disimpan dalam bentuk yang tidak bisa dibaca kembali. Setiap dokumen yang disimpan dipindai antivirus dan tidak punya tautan publik. Tidak ada sistem yang bebas risiko, jadi segera laporkan bila Anda melihat hal yang janggal."] },
        { judul: "Hak Anda", teks: ["Anda bisa meminta penjelasan tentang penggunaan data Anda, salinannya, dan perbaikan bila ada yang keliru. Anda juga bisa menarik persetujuan notifikasi atau meminta akun dinonaktifkan. Hak ini diatur dalam UU Nomor 27 Tahun 2022 Pasal 5 sampai Pasal 13, dengan pengecualian dalam Pasal 15.", "Permintaan menghapus data permohonan mungkin tidak bisa dipenuhi selama data itu masih wajib disimpan. Alasannya akan dijelaskan.", "Bila terjadi kebocoran data pribadi, pemilik data diberi tahu sesuai Pasal 46 undang-undang yang sama."] },
        { judul: "Menghubungi kami", teks: [prototipe ? "Selama uji coba, sampaikan pertanyaan, permintaan, atau laporan kepada pengembang yang memberi Anda tautan ini." : "Sampaikan pertanyaan, permintaan, atau laporan tentang data Anda kepada petugas PTSP. Sebutkan ID Nadine permohonan bila ada, tetapi jangan menyebutkan kode verifikasi atau kode masuk."] },
        { judul: "Bila naskah ini berubah", teks: ["Tanggal berlaku di awal halaman ikut diganti. Perubahan penting diumumkan di HARMONI sebelum berlaku."] },
      ],
    },
  ];
}
