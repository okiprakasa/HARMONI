import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { rute } from "@/lib/rute";

// Dokumen salah unggah disembunyikan, bukan dihapus.
export const POST = rute({ peran: ["tu", "pelaksana", "kasi"], skema: z.object({}) }, async ({ p, params }) => {
  const { count } = await db.dokumen.updateMany({ where: { id: params.id, pemilik_id: p.id, dibatalkan_pada: null }, data: { dibatalkan_pada: new Date() } });
  if (!count) throw new Galat("Hanya pengunggahnya yang bisa menarik dokumen ini.", 403);
  await catatAudit(db, p, "Menarik dokumen", "dokumen", params.id);
});
