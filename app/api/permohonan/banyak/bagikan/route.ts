import { satuPersatu, skemaBanyakBagikan } from "@/lib/layanan/banyak";
import { bagikan } from "@/lib/layanan/permohonan";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";

export const POST = rute({ peran: ["kasi"], skema: skemaBanyakBagikan }, async ({ p, isi }) => {
  const hasil = await satuPersatu(isi.daftar, (k, x) => bagikan(k, x.id, x.pelaksana_id, p));
  void bangunkanAntrean();
  return hasil;
});
