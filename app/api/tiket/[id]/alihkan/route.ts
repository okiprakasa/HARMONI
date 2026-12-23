import { z } from "zod";
import { transaksi } from "@/lib/layanan/permohonan";
import { alihkanTiket } from "@/lib/layanan/tiket";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["kasi"], skema: z.object({ petugas_id: z.uuid("Pilih petugas lebih dulu.") }) }, async ({ p, isi, params }) => {
  const hasil = await transaksi((k) => alihkanTiket(k, params.id, isi.petugas_id, p));
  void bangunkanAntrean();
  return hasil;
});
