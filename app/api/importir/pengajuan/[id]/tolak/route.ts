import { skemaTolak, tolakAkun } from "@/lib/layanan/importir";
import { transaksi } from "@/lib/layanan/permohonan";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["tu"], skema: skemaTolak }, async ({ p, isi, params }) => {
  await transaksi((k) => tolakAkun(k, params.id, isi.alasan, p));
  void bangunkanAntrean();
});
