import { transaksi } from "@/lib/layanan/permohonan";
import { balasTiket, skemaPesan } from "@/lib/layanan/tiket";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["ptsp", "pelaksana", "kasi"], skema: skemaPesan }, async ({ p, isi, params }) => {
  const hasil = await transaksi((k) => balasTiket(k, params.id, isi.isi, p));
  void bangunkanAntrean();
  return hasil;
});
