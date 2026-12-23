import type { Metadata } from "next";
import Link from "next/link";
import { BuatTiket } from "@/komponen/tiket";
import { topikFaq } from "@/lib/layanan/faq";
import { ambilPengaturan } from "@/lib/pengaturan";
import { wajibPeran } from "@/lib/sesi";
export const metadata: Metadata = { title: "Pertanyaan baru" };
export default async function Baru({ searchParams }: { searchParams: Promise<{ nadine?: string | string[] }> }) {
  await wajibPeran("ptsp");
  const { nadine } = await searchParams;
  const [topik, { target_jawab_hari }] = await Promise.all([topikFaq(), ambilPengaturan("tiket")]);
  return (
    <div className="tumpuk sempit">
      <div className="rapat"><h1>Pertanyaan baru</h1><p>Mungkin sudah terjawab di <Link href="/faq">FAQ</Link>. Kalau belum, tulis di sini. Target jawaban pertama {target_jawab_hari} hari kerja.</p></div>
      <BuatTiket topik={topik} nadine={typeof nadine === "string" && /^\d{1,20}$/.test(nadine) ? nadine : undefined} />
    </div>
  );
}
