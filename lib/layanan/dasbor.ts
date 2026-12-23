import { db } from "@/lib/db";
import { hitungHariKerja } from "@/lib/hari-kerja";
import { ambilLibur } from "@/lib/pengaturan";
import type { PenggunaSesi } from "@/lib/sesi";
import { NAMA_TAHAP, STATUS, sudahSelesai, type Tahap } from "@/lib/status";
import { hariIni, isi } from "@/lib/waktu";
import { hitungan, kemendesakan, SERTA } from "./permohonan";

const rata = (a: number[]) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null);

export async function dataDasbor(p: PenggunaSesi) {
  const seksi = p.peran === "kasi" ? { OR: [{ seksi: p.seksi }, { seksi: null }] } : {};
  const [libur, berkas] = await Promise.all([
    ambilLibur(),
    db.permohonan.findMany({ where: { dibatalkan_pada: null, ...seksi }, include: SERTA }),
  ]);
  const semua = berkas.map((b) => ({ b, h: hitungan(b, libur) }));
  const aktif = semua.filter(({ b }) => !sudahSelesai(b.status)).sort((x, y) => kemendesakan(x.b, x.h) - kemendesakan(y.b, y.h));

  const hariPerTahap = new Map<Tahap, number[]>();
  for (const { b } of semua) {
    // Kunjungan berulang ke tahap yang sama dijumlahkan per berkas.
    const jumlah = new Map<Tahap, number>();
    b.riwayat.forEach((r, i) => {
      const t = STATUS[r.status].tahap;
      if (t === "terbit" || t === "ditolak") return;
      const akhir = b.riwayat[i + 1] ? isi(b.riwayat[i + 1]!.tanggal_kejadian) : hariIni();
      jumlah.set(t, (jumlah.get(t) ?? 0) + hitungHariKerja(isi(r.tanggal_kejadian), akhir, libur));
    });
    jumlah.forEach((n, t) => hariPerTahap.set(t, [...(hariPerTahap.get(t) ?? []), n]));
  }
  const tahap = (Object.keys(NAMA_TAHAP) as Tahap[]).map((t) => ({
    tahap: t, nama: NAMA_TAHAP[t], jumlah: semua.filter(({ b }) => STATUS[b.status].tahap === t).length, rata: rata(hariPerTahap.get(t) ?? []),
  }));

  const beban = new Map<string, { nama: string; aktif: number; mendekati: number; lewat: number }>();
  for (const { b, h } of aktif) {
    const kunci = b.pelaksana?.id ?? "";
    const x = beban.get(kunci) ?? { nama: b.pelaksana?.nama ?? "Belum dibagikan", aktif: 0, mendekati: 0, lewat: 0 };
    x.aktif++;
    if (h.tanda === "mendekati") x.mendekati++;
    if (h.tanda === "lewat") x.lewat++;
    beban.set(kunci, x);
  }
  const lab = semua.filter(({ b }) => b.uji_lab.length);
  return {
    tahap, aktif,
    mendekati: aktif.filter(({ h }) => h.tanda === "mendekati").length,
    lewat: aktif.filter(({ h }) => h.tanda === "lewat").length,
    dataLewat: aktif.filter(({ h }) => h.dataLewat).length,
    rataLab: rata(lab.map(({ h }) => h.lab)), jumlahLab: lab.length,
    beban: [...beban.values()].sort((a, b) => b.aktif - a.aktif),
  };
}
