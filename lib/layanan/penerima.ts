import type { Koneksi } from "@/lib/db";
import type { Peran } from "@/lib/generated/prisma/enums";
import { kabariPegawai } from "@/lib/notifikasi";

export const semuaPeran = async (k: Koneksi, peran: Peran) => (await k.pengguna.findMany({ where: { peran, aktif: true }, select: { id: true } })).map((x) => x.id);

/** Kasi seksi yang bersangkutan. Bila tidak ada, semua Kasi. */
export async function kasiUntuk(k: Koneksi, seksi: string | null | undefined): Promise<string[]> {
  const semua = await k.pengguna.findMany({ where: { peran: "kasi", aktif: true }, select: { id: true, seksi: true } });
  const cocok = semua.filter((x) => seksi && x.seksi === seksi);
  return (cocok.length ? cocok : semua).map((x) => x.id);
}

/** Pelaksana yang masih aktif. Bila belum dibagikan atau sudah tidak aktif, Kasi seksinya. */
export async function pemegang(k: Koneksi, b: { pelaksana_id: string | null; seksi: string | null }): Promise<string[]> {
  if (b.pelaksana_id && (await k.pengguna.count({ where: { id: b.pelaksana_id, aktif: true } }))) return [b.pelaksana_id];
  return kasiUntuk(k, b.seksi);
}

type Kabar = Parameters<typeof kabariPegawai>[2];
/** Orang yang mengerjakannya sendiri tidak perlu dikabari. */
export async function kabariSemua(k: Koneksi, ke: string[], a: Kabar, kecuali?: string | null) {
  for (const id of new Set(ke)) if (id !== kecuali) await kabariPegawai(k, id, { ...a, kunci_unik: a.kunci_unik && `${a.kunci_unik}:${id}` });
}
