import { transaksi } from "@/lib/layanan/permohonan";
import { buatTiket, skemaTiket } from "@/lib/layanan/tiket";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["ptsp"], skema: skemaTiket }, async ({ p, isi }) => {
  const hasil = await transaksi((k) => buatTiket(k, isi, p));
  void bangunkanAntrean();
  return hasil;
});
