import { catatDisposisi, transaksi } from "@/lib/layanan/permohonan";
import { skemaDisposisi } from "@/lib/layanan/skema";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";

export const POST = rute({ peran: ["tu"], skema: skemaDisposisi }, async ({ p, isi, params }) => {
  const hasil = await transaksi((k) => catatDisposisi(k, params.id, isi, p));
  void bangunkanAntrean();
  return hasil;
});
