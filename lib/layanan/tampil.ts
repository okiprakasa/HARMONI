import { db, type Prisma } from "@/lib/db";
import { samaHash } from "@/lib/kripto";
import { jejakLuar } from "@/lib/jejak";
import { ambilLibur, ambilPengaturan, type Kolom, type Pihak } from "@/lib/pengaturan";
import { NAMA_TAHAP, STATUS, tampilPos, type Tahap } from "@/lib/status";
import { isi, isiAtauNull } from "@/lib/waktu";
import type { PenggunaSesi } from "@/lib/sesi";
import { hashVerifikasi, hitungan, SERTA, type Berkas } from "./permohonan";

export type TampilLuar = {
  id_nadine: string;
  tahap: string;
  jejak: { tahap: Tahap; tanggal: string; judul: string; keterangan: string }[];
  perusahaan?: string;
  barang?: string;
  nomor_pksi?: string | null;
  tanggal_pksi?: string | null;
  pos_tarif?: string | null;
  analis?: string | null;
  hitungan?: { hari: number; batas: string | null; lewat: boolean };
};

/** Hanya kolom yang diizinkan pengaturan yang keluar dari server. */
export function saringLuar(b: Berkas, kolom: Record<Kolom, boolean>, libur: Set<string>): TampilLuar {
  const jejak = jejakLuar(
    b.riwayat.map((r) => ({ status: r.status, tanggal: isi(r.tanggal_kejadian) })),
    b.permintaan_data.map((d) => ({ tanggal: isi(d.tanggal), batas: isi(d.batas) })),
  ).map(({ tahap, tanggal, judul, keterangan }) => ({ tahap, tanggal, judul, keterangan }));
  const h = kolom.hitungan ? hitungan(b, libur) : null;
  return {
    id_nadine: b.id_nadine,
    tahap: NAMA_TAHAP[STATUS[b.status].tahap],
    jejak,
    ...(kolom.nama && { perusahaan: b.importir.nama, barang: b.nama_barang }),
    ...(kolom.pksi && { nomor_pksi: b.nomor_pksi, tanggal_pksi: isiAtauNull(b.tanggal_pksi) }),
    ...(kolom.pos_tarif && { pos_tarif: tampilPos(b.pos_tetap) }),
    ...(kolom.analis && { analis: b.pelaksana?.nama ?? null }),
    ...(h && { hitungan: { hari: h.hari, batas: h.batas, lewat: h.tanda === "lewat" } }),
  };
}

export async function lacakPublik(id_nadine: string, kode: string): Promise<TampilLuar | null> {
  const b = await db.permohonan.findFirst({ where: { id_nadine, dibatalkan_pada: null }, include: SERTA });
  // Hash tetap dibandingkan walau ID tidak ada, supaya lama jawabannya tidak berbeda.
  const cocok = samaHash(b?.kode_verifikasi ?? "0".repeat(64), hashVerifikasi(id_nadine, kode));
  if (!b || !cocok) return null;
  return saringLuar(b, (await ambilPengaturan("kolom_tampil")).publik, await ambilLibur());
}

export type HasilCari = {
  id: string; id_nadine: string; perusahaan?: string; barang?: string; nomor_pksi?: string | null; analis?: string | null;
  tahap: string; status?: string; tanggal: string; dibatalkan: boolean;
};

export async function cari(q: string, p: PenggunaSesi, maks = 30): Promise<HasilCari[]> {
  const ptsp = p.peran === "ptsp";
  const kolom = ptsp ? (await ambilPengaturan("kolom_tampil")).ptsp : null;
  const ada = (k: Kolom) => !kolom || kolom[k];
  const memuat = { contains: q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
  const atau: Prisma.permohonanWhereInput[] = [{ id_nadine: memuat }, { rujukan: { some: { id_nadine: memuat } } }];
  if (ada("nama")) atau.push({ importir: { nama: memuat } }, { nama_barang: memuat });
  if (ada("pksi")) atau.push({ nomor_pksi: memuat });
  const daftar = await db.permohonan.findMany({
    where: { ...(q ? { OR: atau } : {}), ...(ptsp ? { dibatalkan_pada: null } : {}) },
    include: { importir: { select: { nama: true } }, pelaksana: { select: { nama: true } }, riwayat: { where: { dibatalkan_pada: null }, orderBy: { urutan: "desc" }, take: 1 } },
    orderBy: { tanggal_diterima: "desc" }, take: maks,
  });
  return daftar.map((b) => ({
    id: b.id, id_nadine: b.id_nadine, tahap: NAMA_TAHAP[STATUS[b.status].tahap], dibatalkan: Boolean(b.dibatalkan_pada),
    tanggal: isi(b.riwayat[0]?.tanggal_kejadian ?? b.tanggal_diterima),
    ...(ada("nama") && { perusahaan: b.importir.nama, barang: b.nama_barang }),
    ...(ada("pksi") && { nomor_pksi: b.nomor_pksi }),
    ...(ada("analis") && { analis: b.pelaksana?.nama ?? null }),
    ...(!ptsp && { status: STATUS[b.status].nama }),
  }));
}
export type { Pihak };
