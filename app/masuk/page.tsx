import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FormMasuk } from "@/komponen/form-masuk";
import { ambilPengguna, BERANDA } from "@/lib/sesi";
export const metadata: Metadata = { title: "Masuk pegawai" };
export default async function Masuk() {
  const p = await ambilPengguna();
  if (p) redirect(BERANDA[p.peran]);
  return (
    <div className="tumpuk sempit">
      <div className="rapat"><h1>Masuk pegawai</h1><p className="redup">Untuk Direktorat Teknis Kepabeanan dan petugas PTSP. Akun dibuat oleh admin.</p></div>
      <FormMasuk />
    </div>
  );
}
