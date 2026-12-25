import { Surel } from "@/komponen/surel";
import type { Metadata } from "next";
import Link from "next/link";
import { Keluar, NotifikasiHp, Telegram } from "@/komponen/akun";
import { db } from "@/lib/db";
import { wajibPeran } from "@/lib/sesi";
import { NAMA_PERAN } from "@/lib/status";
import { telegramSiap } from "@/lib/telegram";
import { version as versi } from "@/package.json";
export const metadata: Metadata = { title: "Akun" };
export default async function Akun() {
  const p = await wajibPeran();
  const [siap, tg, usaha] = await Promise.all([telegramSiap(), db.telegram.findUnique({ where: { pengguna_id: p.id } }), p.perusahaan_id ? db.perusahaan.findUnique({ where: { id: p.perusahaan_id } }) : null]);
  return (
    <div className="tumpuk sempit">
      <h1>Akun</h1>
      <section className="lembar"><h2>{p.nama}</h2><dl className="data"><dt>Email</dt><dd><Surel a={p.email} /></dd><dt>Peran</dt><dd>{NAMA_PERAN[p.peran]}</dd>{usaha && <><dt>Perusahaan</dt><dd>{usaha.nama}</dd></>}{p.seksi && <><dt>Seksi</dt><dd>{p.seksi}</dd></>}</dl></section>
      <NotifikasiHp kunci={process.env.VAPID_PUBLIC_KEY ?? ""} />
      {(siap || tg?.chat_id) && <Telegram terhubung={Boolean(tg?.chat_id)} />}
      <ul className="daftar">
        {([["/tiket", "Tanya analis", ["kasubdit"]], ["/ringkasan", "Ringkasan klasifikasi", ["ptsp"]], ["/faq/kelola", "Kelola FAQ", ["pelaksana", "kasi", "kasubdit"]], ["/faq", "FAQ", null], ["/panduan", "Panduan", null], ["/ketentuan", "Ketentuan dan privasi", null]] as const)
          .filter(([, , peran]) => !peran || (peran as readonly string[]).includes(p.peran))
          .map(([ke, nama]) => <li key={ke}><Link className="butir satu-kolom" href={ke}>{nama}</Link></li>)}
      </ul>
      <Keluar />
      <p className="redup kecil">HARMONI versi {versi}</p>
    </div>
  );
}
