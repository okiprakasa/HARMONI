import { z } from "zod";
import { bukaKeputusan } from "@/lib/layanan/dokumen";
import { uuidSah } from "@/lib/layanan/kajian";
import { transaksi } from "@/lib/layanan/permohonan";
import { Galat } from "@/lib/galat";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["pelaksana", "kasi"], skema: z.object({}) }, ({ p, params }) => {
  if (!uuidSah(params.id)) throw new Galat("Dokumen tidak ditemukan.", 404);
  return transaksi((k) => bukaKeputusan(k, params.id, p));
});
