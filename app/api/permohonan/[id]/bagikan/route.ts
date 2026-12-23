import { z } from "zod";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
import { bagikan, transaksi } from "@/lib/layanan/permohonan";

export const POST = rute({ peran: ["kasi"], skema: z.object({ pelaksana_id: z.uuid("Pelaksana belum dipilih.") }) }, async ({ p, isi, params }) => {
  await transaksi((k) => bagikan(k, params.id, isi.pelaksana_id, p));
  void bangunkanAntrean();
});
