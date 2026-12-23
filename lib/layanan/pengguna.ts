import { z } from "zod";
import type { Koneksi } from "@/lib/db";
import { opsional, wajib } from "./skema";
export const skemaPengguna = z
  .object({
    nama: wajib("Nama", 200), email: z.string().trim().toLowerCase().pipe(z.email("Alamat email tidak lengkap.")),
    peran: z.enum(["tu", "pelaksana", "kasi", "kasubdit", "direktur", "ptsp", "admin"]), seksi: opsional(100), aktif: z.boolean().default(true),
  })
  .refine((d) => !["pelaksana", "kasi"].includes(d.peran) || d.seksi, { path: ["seksi"], message: "Seksi wajib diisi untuk Pelaksana dan Kasi." });

/** Mengakhiri sesi dan menghentikan notifikasi di semua perangkat orang ini. */
export async function putusPerangkat(k: Koneksi, pengguna_id: string) {
  await k.sesi.deleteMany({ where: { pengguna_id } });
  await k.langganan_push.deleteMany({ where: { pengguna_id } });
  await k.telegram.deleteMany({ where: { pengguna_id } });
}
