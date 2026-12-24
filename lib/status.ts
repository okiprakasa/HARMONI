import type { Peran, StatusPermohonan } from "@/lib/generated/prisma/enums";

export type Status = StatusPermohonan;
export type Tahap =
  | "diterima" | "penelitian" | "menunggu_data" | "uji_laboratorium" | "penyelesaian" | "terbit" | "ditolak";

export const NAMA_TAHAP: Record<Tahap, string> = {
  diterima: "Diterima",
  penelitian: "Penelitian",
  menunggu_data: "Menunggu data pemohon",
  uji_laboratorium: "Uji laboratorium",
  penyelesaian: "Penyelesaian keputusan",
  terbit: "Terbit",
  ditolak: "Ditolak",
};

export const STATUS: Record<Status, { nama: string; tahap: Tahap }> = {
  terdaftar: { nama: "Terdaftar", tahap: "diterima" },
  dalam_disposisi: { nama: "Dalam disposisi", tahap: "diterima" },
  diterima_pelaksana: { nama: "Diterima pelaksana", tahap: "penelitian" },
  pemeriksaan_awal: { nama: "Pemeriksaan awal", tahap: "penelitian" },
  permintaan_data: { nama: "Surat permintaan data terkirim", tahap: "menunggu_data" },
  uji_lab: { nama: "Uji lab diajukan", tahap: "uji_laboratorium" },
  hasil_lab: { nama: "Hasil lab diterima", tahap: "penelitian" },
  penyusunan_kajian: { nama: "Penyusunan kajian", tahap: "penelitian" },
  reviu: { nama: "Reviu Kasi atau Kasubdit", tahap: "penyelesaian" },
  persetujuan_direktur: { nama: "Persetujuan Direktur", tahap: "penyelesaian" },
  terbit: { nama: "PKSI terbit", tahap: "terbit" },
  ditolak: { nama: "Ditolak", tahap: "ditolak" },
};

export const SELESAI: Status[] = ["terbit", "ditolak"];
export const sudahSelesai = (s: Status) => SELESAI.includes(s);

// Pilihan pertama adalah langkah yang paling lazim dan tampil sebagai tombol utama.
// Penolakan bisa dicatat langsung selama penelitian dan reviu, tanpa permintaan data atau persetujuan Direktur lebih dulu.
const LANJUTAN: Record<Status, Status[]> = {
  terdaftar: ["dalam_disposisi", "diterima_pelaksana"],
  dalam_disposisi: ["diterima_pelaksana"],
  diterima_pelaksana: ["pemeriksaan_awal", "penyusunan_kajian", "permintaan_data", "uji_lab", "ditolak"],
  pemeriksaan_awal: ["penyusunan_kajian", "permintaan_data", "uji_lab", "ditolak"],
  permintaan_data: ["pemeriksaan_awal", "reviu", "ditolak"],
  uji_lab: ["hasil_lab", "permintaan_data"],
  hasil_lab: ["penyusunan_kajian", "permintaan_data", "uji_lab", "ditolak"],
  penyusunan_kajian: ["reviu", "permintaan_data", "uji_lab", "ditolak"],
  reviu: ["persetujuan_direktur", "penyusunan_kajian", "ditolak"],
  persetujuan_direktur: ["terbit", "ditolak", "penyusunan_kajian"],
  terbit: [],
  ditolak: [],
};

export function statusLanjutan(dari: Status, labTerbuka: boolean): Status[] {
  const daftar = LANJUTAN[dari];
  // Hasil lab bisa datang saat berkas sudah kembali ke penelitian karena permintaan data.
  if (labTerbuka && ["pemeriksaan_awal", "penyusunan_kajian"].includes(dari)) {
    return ["hasil_lab", ...daftar.filter((s) => s !== "uji_lab" && s !== "reviu")];
  }
  return daftar;
}

export const milikTu = (s: Status) => s === "terdaftar" || s === "dalam_disposisi";

/** Nama tombol untuk pindah ke suatu status. */
export function namaLangkah(ke: Status, dari: Status): string {
  if (dari === "permintaan_data" && ke === "pemeriksaan_awal") return "Nyatakan data lengkap";
  if (kembali(ke, dari)) return "Kembalikan ke penyusunan kajian";
  const nama: Partial<Record<Status, string>> = {
    dalam_disposisi: "Catat disposisi",
    diterima_pelaksana: "Terima berkas",
    pemeriksaan_awal: "Mulai pemeriksaan awal",
    permintaan_data: "Catat permintaan data",
    uji_lab: "Catat uji lab",
    hasil_lab: "Catat hasil lab",
    penyusunan_kajian: "Mulai penyusunan kajian",
    reviu: "Naikkan ke Kasi atau Kasubdit",
    persetujuan_direktur: "Naikkan ke Direktur",
    terbit: "Catat PKSI terbit",
    ditolak: "Catat penolakan",
  };
  return nama[ke] ?? STATUS[ke].nama;
}

/** Atasan mengembalikan berkas. Alasannya wajib ditulis. */
export const kembali = (ke: Status, dari: Status) => (dari === "reviu" || dari === "persetujuan_direktur") && ke === "penyusunan_kajian";

/** Status yang wajib disertai data. Selain ini bisa disimpan dengan satu ketukan. */
export const perluIsian = (ke: Status, dari: Status): boolean =>
  ["permintaan_data", "uji_lab", "hasil_lab", "terbit", "ditolak"].includes(ke) ||
  (dari === "permintaan_data" && ke === "pemeriksaan_awal") || kembali(ke, dari);

export const NAMA_PERAN: Record<Peran, string> = {
  tu: "TU Dirtek",
  pelaksana: "Pelaksana",
  kasi: "Kasi",
  kasubdit: "Kasubdit",
  direktur: "Direktur",
  ptsp: "Petugas PTSP / KBPJ",
  admin: "Admin",
  importir: "Importir",
};
export const SEMUA_PERAN = Object.keys(NAMA_PERAN) as [Peran, ...Peran[]];
export const KLASBAR: Peran[] = ["tu", "pelaksana", "kasi", "kasubdit", "direktur"];

export const digitPos = (s: string) => s.replace(/\D/g, "");
export const tampilPos = (s: string | null) =>
  s && s.length === 8 ? `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6)}` : s;

/** Jenis yang hanya ada di pustaka, ditebak dari isinya saat dibaca. */
export const JENIS_ARSIP: Record<string, string> = { arsip: "Berkas arsip" };
export const JENIS_DOKUMEN: Record<string, string> = {
  permohonan: "Permohonan",
  lampiran: "Lampiran permohonan",
  permintaan_data: "Surat permintaan data",
  nd_uji_lab: "ND uji lab",
  shpib: "SHPIB",
  nota_pengantar: "Nota pengantar kajian",
  data_tambahan: "Data tambahan dari pemohon",
  pksi: "PKSI",
  surat_penolakan: "Surat penolakan",
};
/** Berkas keputusan hanya terbuka untuk pihak luar pada status ini, dan hanya setelah dinyatakan resmi. */
export const KEPUTUSAN: Partial<Record<string, "terbit" | "ditolak">> = { pksi: "terbit", surat_penolakan: "ditolak" };
