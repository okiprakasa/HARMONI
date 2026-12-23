import { db } from "@/lib/db";
export async function pelaksanaSeksi(seksi: string | null) {
  const p = await db.pengguna.findMany({
    where: { peran: "pelaksana", aktif: true, seksi }, orderBy: { nama: "asc" },
    select: { id: true, nama: true, _count: { select: { berkas: { where: { dibatalkan_pada: null, status: { notIn: ["terbit", "ditolak"] } } } } } },
  });
  return p.map((x) => ({ id: x.id, nama: x.nama, aktif: x._count.berkas }));
}
export async function daftarSeksi(): Promise<string[]> {
  const s = await db.pengguna.findMany({ where: { aktif: true, seksi: { not: null } }, distinct: ["seksi"], select: { seksi: true }, orderBy: { seksi: "asc" } });
  return s.map((x) => x.seksi!);
}
/** Seksi lain yang punya Kasi aktif, jadi berkas yang dipindahkan pasti ada yang menerima. */
export async function seksiBerkasi(kecuali: string | null): Promise<string[]> {
  const s = await db.pengguna.findMany({ where: { peran: "kasi", aktif: true, seksi: { not: null } }, distinct: ["seksi"], select: { seksi: true }, orderBy: { seksi: "asc" } });
  return s.map((x) => x.seksi!).filter((x) => x !== kecuali);
}
export const pelaksanaAktif = () => db.pengguna.findMany({ where: { peran: "pelaksana", aktif: true }, orderBy: [{ seksi: "asc" }, { nama: "asc" }], select: { id: true, nama: true, seksi: true } });
