import { z } from "zod";
import { kajianDariPermohonan, PENULIS, simpanKajian, skemaKajian } from "@/lib/layanan/kajian";
import { transaksi } from "@/lib/layanan/permohonan";
import { bacaSegera } from "@/lib/pekerjaan";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: PENULIS, skema: z.union([z.strictObject({ permohonan_id: z.uuid() }), skemaKajian]) }, async ({ p, isi }) => {
  const h = await transaksi((k) => ("permohonan_id" in isi ? kajianDariPermohonan(k, isi.permohonan_id, p) : simpanKajian(k, null, isi, p)));
  if ("permohonan_id" in isi) await bacaSegera();
  return h;
});
