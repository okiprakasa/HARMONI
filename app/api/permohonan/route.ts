import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
import { catatDisposisi, daftarkan, transaksi } from "@/lib/layanan/permohonan";
import { skemaPermohonan } from "@/lib/layanan/skema";

export const POST = rute({ peran: ["tu"], skema: skemaPermohonan }, async ({ p, isi }) => {
  const hasil = await transaksi(async (k) => {
    const h = await daftarkan(k, isi, p);
    if (isi.disposisi) await catatDisposisi(k, h.id, isi.disposisi, p);
    return h;
  });
  void bangunkanAntrean();
  return hasil;
});
