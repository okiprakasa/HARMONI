import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
import { pindahStatus, transaksi } from "@/lib/layanan/permohonan";
import { skemaStatus } from "@/lib/layanan/skema";

export const POST = rute({ peran: ["tu", "pelaksana", "kasi"], skema: skemaStatus }, async ({ p, isi, params }) => {
  const hasil = await transaksi((k) => pindahStatus(k, params.id, isi, p, p));
  void bangunkanAntrean();
  return hasil;
});
