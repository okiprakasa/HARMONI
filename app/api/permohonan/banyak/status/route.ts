import { satuPersatu, skemaBanyakStatus } from "@/lib/layanan/banyak";
import { pindahStatus } from "@/lib/layanan/permohonan";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { rute } from "@/lib/rute";

/** Hak atas setiap berkas tetap diperiksa satu per satu oleh pindahStatus. */
export const POST = rute({ peran: ["tu", "pelaksana", "kasi"], skema: skemaBanyakStatus }, async ({ p, isi }) => {
  const hasil = await satuPersatu(isi.daftar, (k, { id, ...x }) => pindahStatus(k, id, { ...x, catatan: isi.catatan, nomor_ceisa: null }, p, p));
  void bangunkanAntrean();
  return hasil;
});
