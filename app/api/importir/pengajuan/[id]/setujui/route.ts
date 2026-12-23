import { setujuiAkun, skemaSetuju } from "@/lib/layanan/importir";
import { transaksi } from "@/lib/layanan/permohonan";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["tu"], skema: skemaSetuju }, async ({ p, isi, params }) => {
  await transaksi((k) => setujuiAkun(k, params.id, isi.importir_id, p));
  void bangunkanAntrean();
});
