import { z } from "zod";
import type { Koneksi } from "@/lib/db";
import { bacaGalat } from "@/lib/rute";
import { transaksi } from "./permohonan";
import { opsional, skemaStatus, tanggal } from "./skema";

/** Paling banyak berkas dalam satu kali simpan, supaya satu permintaan tidak menahan server terlalu lama. */
const MAKS = 50;
const daftar = <S extends z.ZodType<{ id: string }>>(butir: S) =>
  z.array(butir).min(1, "Belum ada berkas yang dipilih.").max(MAKS, `Paling banyak ${MAKS} berkas sekali simpan.`)
    .refine((d) => new Set(d.map((x) => x.id)).size === d.length, "Ada berkas yang terpilih dua kali. Muat ulang halaman lalu pilih lagi.");
const id = z.uuid("Berkas tidak dikenali.");

/** Langkah dan tanggal boleh berbeda di tiap berkas, misalnya saat naskahnya ditempel dari Nadine. */
export const skemaBanyakStatus = z.object({
  catatan: opsional(2000),
  daftar: daftar(z.object({ id, dari: skemaStatus.shape.dari, ke: skemaStatus.shape.ke, tanggal: tanggal("Tanggal"), nomor: opsional(100), pos_tetap: opsional(20), alasan: opsional(2000) })),
});
export const skemaBanyakBagikan = z.object({ daftar: daftar(z.object({ id, pelaksana_id: z.uuid("Pelaksana belum dipilih.") })) });

export type HasilBanyak = { berhasil: string[]; gagal: { id: string; galat: string; kolom?: string }[] };
/** Setiap berkas disimpan sendiri-sendiri, sehingga satu yang bermasalah tidak membatalkan yang lain. */
export async function satuPersatu<T extends { id: string }>(isi: T[], kerjakan: (k: Koneksi, x: T) => Promise<unknown>): Promise<HasilBanyak> {
  const hasil: HasilBanyak = { berhasil: [], gagal: [] };
  for (const x of isi) {
    try {
      await transaksi((k) => kerjakan(k, x));
      hasil.berhasil.push(x.id);
    } catch (e) {
      const { galat, kolom } = bacaGalat(e);
      hasil.gagal.push({ id: x.id, galat, kolom });
    }
  }
  return hasil;
}
