import type { Metadata } from "next";
import { FormImpor } from "@/komponen/form-impor";
import { wajibPeran } from "@/lib/sesi";
export const metadata: Metadata = { title: "Impor dari Excel" };
export default async function Impor() {
  await wajibPeran("tu");
  return (
    <div className="tumpuk" style={{ maxWidth: 800 }}>
      <div className="rapat"><h1>Impor data awal dari Excel</h1><p>Berkas diperiksa dulu tanpa menyimpan apa pun. Baris yang bermasalah dilaporkan, dan hanya baris yang benar yang diimpor.</p><p>Email ke pemohon tidak dikirim. Kode verifikasinya bisa dibuat dari halaman tiap permohonan.</p><p><a href="/api/impor/templat">Unduh templat Excel</a></p></div>
      <FormImpor />
    </div>
  );
}
