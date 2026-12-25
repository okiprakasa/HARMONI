import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FormMasuk } from "@/komponen/form-masuk";
import { ambilPengguna, BERANDA } from "@/lib/sesi";
export const metadata: Metadata = { title: "Masuk" };
export default async function Masuk() {
  const p = await ambilPengguna();
  if (p) redirect(BERANDA[p.peran]);
  return (
    <div className="tumpuk sempit">
      <div className="rapat"><h1>Masuk</h1><p className="redup">Pegawai memakai email dinas. Importir memakai email yang sudah disetujui.</p></div>
      <FormMasuk />
      <p>Importir dan belum punya akun? <Link href="/daftar">Daftarkan akun importir</Link>.</p>
      <p className="kecil redup"><Link className="tautan-langkah" href="/ketentuan">Ketentuan dan privasi</Link></p>
      <p className="kecil redup">Dikembangkan oleh <b>Oki Matra Prakasa</b></p>
    </div>
  );
}
