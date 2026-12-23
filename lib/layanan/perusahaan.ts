import type { Koneksi } from "@/lib/db";
export const nomorBersih = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
/** Perusahaan berakun dengan nomor identitas ini, atau kosong. */
export async function perusahaanDari(k: Koneksi, nomor: string | null): Promise<string | null> {
  const nomor_identitas = nomorBersih(nomor ?? "");
  return nomor_identitas ? ((await k.perusahaan.findUnique({ where: { nomor_identitas }, select: { id: true } }))?.id ?? null) : null;
}
