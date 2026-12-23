import { z } from "zod";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";
import { gantiKode, transaksi } from "@/lib/layanan/permohonan";

export const POST = rute({ peran: ["tu", "ptsp"], skema: z.object({}) }, async ({ p, params }) => {
  const hasil = await transaksi((k) => gantiKode(k, params.id, p));
  void bangunkanAntrean();
  return hasil;
});
