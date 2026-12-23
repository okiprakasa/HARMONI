import { putuskanFaq, skemaPutusan } from "@/lib/layanan/faq";
import { transaksi } from "@/lib/layanan/permohonan";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["kasi", "kasubdit"], skema: skemaPutusan }, async ({ p, isi, params }) => {
  await transaksi((k) => putuskanFaq(k, params.id, isi, p));
  void bangunkanAntrean();
});
