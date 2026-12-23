import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FormDaftar } from "@/komponen/form-daftar";
import { ambilPengguna, BERANDA } from "@/lib/sesi";
export const metadata: Metadata = { title: "Daftarkan akun importir" };
export default async function Daftar() {
  const p = await ambilPengguna();
  if (p) redirect(BERANDA[p.peran]);
  return (
    <div className="tumpuk sempit">
      <div className="rapat"><h1>Daftarkan akun importir</h1><p>Dengan akun, Anda melihat semua permohonan perusahaan, mengirim data tambahan yang diminta, dan mengunduh PKSI. Untuk melacak satu permohonan saja, <Link href="/">tidak perlu akun</Link>.</p></div>
      <FormDaftar />
    </div>
  );
}
