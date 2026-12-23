import type { Metadata } from "next";
import Link from "next/link";
import { DaftarRingkasan } from "@/komponen/daftar-ringkasan";
import { ringkasanTayang } from "@/lib/layanan/ringkasan";
import { wajibPeran } from "@/lib/sesi";
import { KLASBAR } from "@/lib/status";
export const metadata: Metadata = { title: "Ringkasan klasifikasi" };
export default async function Ringkasan() {
  await wajibPeran("ptsp", ...KLASBAR);
  return (
    <div className="tumpuk" style={{ maxWidth: 800 }}>
      <div className="rapat"><h1>Ringkasan klasifikasi</h1><p>Contoh penetapan yang sudah disetujui untuk membantu menjawab pertanyaan umum. Ringkasan ini bukan penetapan untuk barang lain. Pemohon tetap perlu mengajukan PKSI.</p></div>
      <DaftarRingkasan isi={await ringkasanTayang()} />
      <p>Tidak menemukan jawabannya? <Link href="/tiket/baru">Tanya analis</Link></p>
    </div>
  );
}
