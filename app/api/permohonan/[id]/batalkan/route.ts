import { z } from "zod";
import { rute } from "@/lib/rute";
import { batalkan, transaksi } from "@/lib/layanan/permohonan";
import { wajib } from "@/lib/layanan/skema";

export const POST = rute({ peran: ["tu"], skema: z.object({ alasan: wajib("Alasan pembatalan", 1000) }) }, ({ p, isi, params }) =>
  transaksi((k) => batalkan(k, params.id, isi.alasan, p)),
);
