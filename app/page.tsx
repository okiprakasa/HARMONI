import Link from "next/link";
import { redirect } from "next/navigation";
import { CeritaAlur } from "@/komponen/alur-3d";
import { FormLacak } from "@/komponen/form-lacak";
import { ambilPengguna, BERANDA } from "@/lib/sesi";

export default async function Lacak() {
  const p = await ambilPengguna();
  if (p) redirect(BERANDA[p.peran]);
  return (
    <div className="tumpuk beranda-lacak">
      <CeritaAlur ringkas />
      <div className="rapat">
        <h1>Lacak permohonan PKSI</h1>
        <p className="redup">Penetapan Klasifikasi Sebelum Impor (PMK 194/PMK.04/2016).</p>
      </div>
      <FormLacak />
      <p className="kecil redup">Kode verifikasi hilang? Petugas PTSP bisa membuat kode baru. Pertanyaan umum dijawab di <Link href="/faq">halaman FAQ</Link>.</p>
      <p className="kecil redup">Bila statusnya berbeda dengan surat resmi, yang berlaku adalah surat resmi. <Link className="tautan-langkah" href="/ketentuan">Ketentuan dan privasi</Link></p>
    </div>
  );
}
