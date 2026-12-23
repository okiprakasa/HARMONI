import { db, type Prisma } from "@/lib/db";
import { hitungHariKerja, tambahHariKalender } from "@/lib/hari-kerja";
import { ambilLibur } from "@/lib/pengaturan";
import type { PenggunaSesi } from "@/lib/sesi";
import { NAMA_TAHAP, SELESAI, STATUS, type Tahap } from "@/lib/status";
import { hariIni, isi, keDate } from "@/lib/waktu";
import { hitungan, kemendesakan, SERTA } from "./permohonan";

const rata = (a: number[]) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null);

const CACHE_MS = 10 * 60_000;
type Rata = { waktu: number; tahap: Partial<Record<Tahap, number | null>>; lab: number | null; jumlahLab: number };
const g = globalThis as { harmoniRata?: Map<string, Rata> };

/** Rata-rata dari berkas yang berjalan dan yang selesai dalam satu tahun terakhir. Dihitung ulang tiap 10 menit. */
async function rataRata(kunci: string, saring: Prisma.permohonanWhereInput, libur: Set<string>): Promise<Rata> {
  const simpan = (g.harmoniRata ??= new Map());
  const ada = simpan.get(kunci);
  if (ada && Date.now() - ada.waktu < CACHE_MS) return ada;
  const kini = hariIni(), sejak = keDate(tambahHariKalender(kini, -365));
  const berkas = await db.permohonan.findMany({
    where: { dibatalkan_pada: null, AND: [saring, { OR: [{ status: { notIn: SELESAI } }, { tanggal_pksi: { gte: sejak } }, { tanggal_tolak: { gte: sejak } }] }] },
    select: { riwayat: { where: { dibatalkan_pada: null }, orderBy: { urutan: "asc" }, select: { status: true, tanggal_kejadian: true } }, uji_lab: { where: { dibatalkan_pada: null }, select: { tanggal_nd: true, tanggal_shpib: true } } },
  });
  const perTahap = new Map<Tahap, number[]>(), lab: number[] = [];
  for (const b of berkas) {
    // Kunjungan berulang ke tahap yang sama dijumlahkan per berkas.
    const jumlah = new Map<Tahap, number>();
    b.riwayat.forEach((r, i) => {
      const t = STATUS[r.status].tahap;
      if (t === "terbit" || t === "ditolak") return;
      const akhir = b.riwayat[i + 1] ? isi(b.riwayat[i + 1]!.tanggal_kejadian) : kini;
      jumlah.set(t, (jumlah.get(t) ?? 0) + hitungHariKerja(isi(r.tanggal_kejadian), akhir, libur));
    });
    jumlah.forEach((n, t) => (perTahap.get(t) ?? perTahap.set(t, []).get(t)!).push(n));
    if (b.uji_lab.length) lab.push(b.uji_lab.reduce((n, u) => n + hitungHariKerja(isi(u.tanggal_nd), u.tanggal_shpib ? isi(u.tanggal_shpib) : kini, libur), 0));
  }
  const hasil: Rata = { waktu: Date.now(), tahap: Object.fromEntries([...perTahap].map(([t, n]) => [t, rata(n)])), lab: rata(lab), jumlahLab: lab.length };
  simpan.set(kunci, hasil);
  return hasil;
}

export async function dataDasbor(p: PenggunaSesi) {
  const seksi: Prisma.permohonanWhereInput = p.peran === "kasi" ? { OR: [{ seksi: p.seksi }, { seksi: null }] } : {};
  const libur = await ambilLibur();
  const [berkas, perStatus, rerata] = await Promise.all([
    db.permohonan.findMany({ where: { dibatalkan_pada: null, status: { notIn: SELESAI }, ...seksi }, include: SERTA }),
    db.permohonan.groupBy({ by: ["status"], where: { dibatalkan_pada: null, ...seksi }, _count: true }),
    rataRata(p.peran === "kasi" ? `kasi:${p.seksi}` : "semua", seksi, libur),
  ]);
  const aktif = berkas.map((b) => ({ b, h: hitungan(b, libur) })).sort((x, y) => kemendesakan(x.b, x.h) - kemendesakan(y.b, y.h));
  const tahap = (Object.keys(NAMA_TAHAP) as Tahap[]).map((t) => ({
    tahap: t, nama: NAMA_TAHAP[t], rata: rerata.tahap[t] ?? null, jumlah: perStatus.filter((s) => STATUS[s.status].tahap === t).reduce((n, s) => n + s._count, 0),
  }));

  const beban = new Map<string, { id: string; nama: string; aktif: number; mendekati: number; lewat: number }>();
  for (const { b, h } of aktif) {
    const kunci = b.pelaksana?.id ?? "";
    const x = beban.get(kunci) ?? { id: kunci || "belum", nama: b.pelaksana?.nama ?? "Belum dibagikan", aktif: 0, mendekati: 0, lewat: 0 };
    x.aktif++;
    if (h.tanda === "mendekati") x.mendekati++;
    if (h.tanda === "lewat") x.lewat++;
    beban.set(kunci, x);
  }
  return {
    tahap, aktif,
    mendekati: aktif.filter(({ h }) => h.tanda === "mendekati").length,
    lewat: aktif.filter(({ h }) => h.tanda === "lewat").length,
    dataLewat: aktif.filter(({ h }) => h.dataLewat).length,
    rataLab: rerata.lab, jumlahLab: rerata.jumlahLab,
    beban: [...beban.values()].sort((a, b) => b.aktif - a.aktif),
  };
}
