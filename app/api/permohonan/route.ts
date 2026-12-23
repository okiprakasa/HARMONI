import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
import { daftarkan, transaksi } from "@/lib/layanan/permohonan";
import { skemaPermohonan } from "@/lib/layanan/skema";

export const POST = rute({ peran: ["tu"], skema: skemaPermohonan }, async ({ p, isi }) => {
  const hasil = await transaksi((k) => daftarkan(k, isi, p));
  void bangunkanAntrean();
  return hasil;
});
