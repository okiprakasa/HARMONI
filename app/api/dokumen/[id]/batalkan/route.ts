import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { hitungUlang, segarkanKajian } from "@/lib/layanan/ciri";
import { milikPerusahaan } from "@/lib/layanan/importir";
import { rute } from "@/lib/rute";

// Dokumen salah unggah disembunyikan, bukan dihapus.
export const POST = rute({ peran: ["tu", "pelaksana", "kasi", "importir"], skema: z.object({}) }, async ({ p, params }) => {
  // Importir hanya bisa menarik selama datanya masih diminta dan belum dicatat di Nadine.
  const batas = p.peran === "importir" ? { dicatat_di_nadine: false, permohonan: { status: "permintaan_data" as const, ...milikPerusahaan(p) } } : {};
  const { count } = await db.dokumen.updateMany({ where: { id: params.id, pemilik_id: p.id, dibatalkan_pada: null, ...batas }, data: { dibatalkan_pada: new Date() } });
  if (!count) throw new Galat(p.peran === "importir" ? "Dokumen ini sudah dicatat petugas atau permintaan datanya sudah ditutup, sehingga tidak bisa ditarik." : "Hanya pengunggahnya yang bisa menarik dokumen ini.", 403);
  const d = await db.dokumen.findUniqueOrThrow({ where: { id: params.id }, select: { kajian_id: true, permohonan_id: true } });
  if (d.kajian_id) await hitungUlang(db, d.kajian_id);
  else if (d.permohonan_id) await segarkanKajian(db, d.permohonan_id);
  await catatAudit(db, p, "Menarik dokumen", "dokumen", params.id);
});
