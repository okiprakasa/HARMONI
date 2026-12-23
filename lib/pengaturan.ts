import type { AturanJam } from "./hari-kerja";
import { db, type Koneksi } from "./db";
import { hariIni, isi, keDate } from "./waktu";

export type Pihak = "ptsp" | "importir" | "publik";
export const KOLOM = {
  nama: "Nama perusahaan dan nama barang",
  pksi: "Nomor dan tanggal PKSI",
  pos_tarif: "Pos tarif hasil penetapan",
  analis: "Nama analis",
  hitungan: "Hitungan hari dan peringatan lewat waktu",
  dokumen: "Dokumen",
  catatan: "Nota pengantar, SHPIB, catatan internal",
} as const;
export type Kolom = keyof typeof KOLOM;
export type KolomTampil = Record<Pihak, Record<Kolom, boolean>>;

export type Pengaturan = {
  aturan_jam: AturanJam;
  kolom_tampil: KolomTampil;
  masuk: { domain_pegawai: string[]; otp_menit: number; otp_percobaan: number; sesi_jam: number };
  lacak: { jendela_menit: number; per_ip: number; per_id: number };
  berkas: { maks_mb: number; maks_importir_mb?: number };
  tiket: { target_jawab_hari: number };
  pustaka: { masa_berlaku_tahun: number; ocr_halaman: number; ai_lokal: boolean; ai_model: string };
  notifikasi: { push: boolean; email: boolean; telegram?: boolean; tunda_detik: number };
};
export type KunciPengaturan = keyof Pengaturan;

/** Nilai yang berlaku pada suatu tanggal. Bila lebih dari satu, catatan terakhir yang dipakai. */
export async function barisBerlaku(kunci: KunciPengaturan, tanggal = hariIni(), k: Koneksi = db) {
  const baris =
    (await k.pengaturan.findFirst({
      where: { kunci, berlaku_mulai: { lte: keDate(tanggal) } },
      orderBy: [{ berlaku_mulai: "desc" }, { urutan: "desc" }],
    })) ?? (await k.pengaturan.findFirst({ where: { kunci }, orderBy: [{ berlaku_mulai: "asc" }, { urutan: "desc" }] }));
  if (!baris) throw new Error(`Pengaturan "${kunci}" belum ada. Jalankan npm run migrasi.`);
  return baris;
}

export async function ambilPengaturan<K extends KunciPengaturan>(kunci: K, k: Koneksi = db): Promise<Pengaturan[K]> {
  return (await barisBerlaku(kunci, undefined, k)).nilai as unknown as Pengaturan[K];
}

export async function ambilLibur(k: Koneksi = db): Promise<Set<string>> {
  return new Set((await k.hari_libur.findMany({ select: { tanggal: true } })).map((h) => isi(h.tanggal)));
}

/** Tahun berjalan dan tahun depan yang daftar liburnya belum dinyatakan lengkap oleh admin. */
export async function tahunLiburKosong(): Promise<number[]> {
  const tahun = Number(hariIni().slice(0, 4));
  const lengkap = new Set((await db.tahun_libur.findMany()).map((t) => t.tahun));
  return [tahun, tahun + 1].filter((t) => !lengkap.has(t));
}
