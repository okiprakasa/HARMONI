import { cache } from "react";
import { cookies } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import type { Peran } from "@/lib/generated/prisma/enums";
import { db } from "./db";
import { hashKode } from "./kripto";

export const NAMA_COOKIE = "harmoni_sesi";
export type PenggunaSesi = { id: string; nama: string; email: string; peran: Peran; seksi: string | null; perusahaan_id: string | null };

export const ambilPengguna = cache(async (): Promise<PenggunaSesi | null> => {
  const token = (await cookies()).get(NAMA_COOKIE)?.value;
  if (!token) return null;
  const s = await db.sesi.findUnique({ where: { token_hash: hashKode("sesi", token) }, include: { pengguna: true } });
  if (!s || s.kedaluwarsa < new Date() || !s.pengguna.aktif) return null;
  const { id, nama, email, peran, seksi, perusahaan_id } = s.pengguna;
  return { id, nama, email, peran, seksi, perusahaan_id };
});

/** Dipanggil di setiap halaman pegawai. Peran yang tidak berhak mendapat jawaban 403 dari server. */
export async function wajibPeran(...peran: Peran[]): Promise<PenggunaSesi> {
  const p = await ambilPengguna();
  if (!p) redirect("/masuk");
  if (peran.length && !peran.includes(p.peran)) forbidden();
  return p;
}

export const BERANDA: Record<Peran, string> = {
  tu: "/cari", pelaksana: "/berkas", kasi: "/berkas", kasubdit: "/dasbor", direktur: "/dasbor", ptsp: "/cari", admin: "/pengaturan", importir: "/saya",
};
