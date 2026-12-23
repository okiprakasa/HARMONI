import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
import { perbaiki, transaksi } from "@/lib/layanan/permohonan";
import { skemaPermohonan } from "@/lib/layanan/skema";

export const PUT = rute({ peran: ["tu"], skema: skemaPermohonan }, async ({ p, isi, params }) => {
  const hasil = await transaksi((k) => perbaiki(k, params.id, isi, p));
  void bangunkanAntrean();
  return hasil;
});
