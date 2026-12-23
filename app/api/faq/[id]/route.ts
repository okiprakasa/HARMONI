import { simpanFaq, skemaFaq } from "@/lib/layanan/faq";
import { transaksi } from "@/lib/layanan/permohonan";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
export const PUT = rute({ peran: ["pelaksana", "kasi", "kasubdit"], skema: skemaFaq }, async ({ p, isi, params }) => {
  const hasil = await transaksi((k) => simpanFaq(k, params.id, isi, p));
  void bangunkanAntrean();
  return hasil;
});
