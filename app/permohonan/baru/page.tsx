import type { Metadata } from "next";
import Link from "next/link";
import { FormPermohonan } from "@/komponen/form-permohonan";
import { daftarSeksi, pelaksanaAktif } from "@/lib/layanan/seksi";
import { wajibPeran } from "@/lib/sesi";
import { hariIni } from "@/lib/waktu";
export const metadata: Metadata = { title: "Daftarkan permohonan" };
export default async function Baru() {
  await wajibPeran("tu");
  return (
    <div className="tumpuk" style={{ maxWidth: 800 }}>
      <div className="rapat"><h1>Daftarkan permohonan</h1><p className="redup">Urutannya mengikuti formulir Lampiran huruf A PMK 194/PMK.04/2016. Punya banyak data lama? <Link href="/impor">Impor dari Excel</Link>.</p></div>
      <FormPermohonan hariIni={hariIni()} seksi={await daftarSeksi()} pelaksana={await pelaksanaAktif()} />
    </div>
  );
}
