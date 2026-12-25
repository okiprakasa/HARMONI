import type { Metadata } from "next";
import Link from "next/link";
import { DaftarFaq } from "@/komponen/daftar-faq";
import { db } from "@/lib/db";
import { ambilPengguna } from "@/lib/sesi";
import { isi } from "@/lib/waktu";
export const metadata: Metadata = { title: "FAQ" };
export default async function Faq() {
  const [p, f] = await Promise.all([
    ambilPengguna(),
    db.faq.findMany({ where: { status: "tayang", diarsipkan: null }, orderBy: { urutan: "asc" }, select: { id: true, topik: true, pertanyaan: true, jawaban: true, dasar: true, mutakhir: true } }),
  ]);
  return (
    <div className="tumpuk" style={{ maxWidth: 800 }}>
      <div className="rapat"><h1>Pertanyaan umum tentang PKSI</h1><p className="redup">Penjelasan umum, bukan penetapan klasifikasi untuk barang tertentu. <Link href="/ketentuan#penafian">Baca penafian</Link></p>{p?.peran === "ptsp" && <p><Link href="/ringkasan">Ringkasan klasifikasi dari analis</Link></p>}{p && ["pelaksana", "kasi", "kasubdit"].includes(p.peran) && <p><Link href="/faq/kelola">Kelola FAQ</Link></p>}</div>
      <DaftarFaq butir={f.map((x) => ({ ...x, mutakhir: isi(x.mutakhir) }))} />
    </div>
  );
}
