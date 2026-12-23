import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { Galat } from "@/lib/galat";
import { lepasTagBerkas } from "@/lib/layanan/arsip";
import { hitungUlang } from "@/lib/layanan/ciri";
import { milikPerusahaan } from "@/lib/layanan/importir";
import { uuidSah } from "@/lib/layanan/kajian";
import { transaksi } from "@/lib/layanan/permohonan";
import { rute } from "@/lib/rute";

// Dokumen salah unggah disembunyikan, bukan dihapus.
export const POST = rute({ peran: ["tu", "pelaksana", "kasi", "importir"], skema: z.object({}) }, ({ p, params }) => transaksi(async (k) => {
  // Importir hanya bisa menarik selama datanya masih diminta dan belum dicatat di Nadine. Kasi juga bisa menarik berkas anggota seksinya dan berkas arsip.
  const hak = p.peran === "importir" ? { pemilik_id: p.id, dicatat_di_nadine: false, permohonan: { status: "permintaan_data" as const, ...milikPerusahaan(p) } }
    : p.peran === "kasi" ? { OR: [{ pemilik_id: p.id }, { permohonan_id: null }, { permohonan: { seksi: p.seksi, dibatalkan_pada: null }, dicatat_di_nadine: true }] } : { pemilik_id: p.id };
  const { count } = uuidSah(params.id) ? await k.dokumen.updateMany({ where: { id: params.id, dibatalkan_pada: null, ...hak }, data: { dibatalkan_pada: new Date() } }) : { count: 0 };
  if (!count) throw new Galat(p.peran === "importir" ? "Dokumen ini sudah dicatat petugas atau permintaan datanya sudah ditutup, sehingga tidak bisa ditarik." : "Hanya pengunggahnya atau Kasi seksinya yang bisa menarik dokumen ini.", 403);
  const d = await k.dokumen.findUniqueOrThrow({ where: { id: params.id }, select: { kajian_id: true, permohonan: { select: { kajian: { select: { id: true } } } } } });
  const kajian_id = d.kajian_id ?? d.permohonan?.kajian?.id;
  if (kajian_id) {
    await lepasTagBerkas(k, kajian_id, params.id);
    await hitungUlang(k, kajian_id);
  }
  await catatAudit(k, p, "Menarik dokumen", "dokumen", params.id);
}));
