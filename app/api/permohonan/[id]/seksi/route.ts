import { z } from "zod";
import { pindahSeksi, transaksi } from "@/lib/layanan/permohonan";
import { wajib } from "@/lib/layanan/skema";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["kasi"], skema: z.object({ seksi: wajib("Seksi tujuan", 100), alasan: wajib("Alasan", 1000) }) }, async ({ p, isi, params }) => {
  await transaksi((k) => pindahSeksi(k, params.id, isi.seksi, isi.alasan, p));
  void bangunkanAntrean();
});
