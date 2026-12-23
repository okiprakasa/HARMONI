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
      <section className="lembar"><h2>{p.nama}</h2><dl className="data"><dt>Email</dt><dd>{p.email.split("@")[0]}<wbr />@{p.email.split("@")[1]}</dd><dt>Peran</dt><dd>{NAMA_PERAN[p.peran]}</dd>{usaha && <><dt>Perusahaan</dt><dd>{usaha.nama}</dd></>}{p.seksi && <><dt>Seksi</dt><dd>{p.seksi}</dd></>}</dl></section>
      <NotifikasiHp kunci={process.env.VAPID_PUBLIC_KEY ?? ""} />
      {(siap || tg?.chat_id) && <Telegram terhubung={Boolean(tg?.chat_id)} />}
      <p>{p.peran === "kasubdit" && <><Link href="/tiket">Tanya analis</Link>. </>}<Link href="/faq">FAQ</Link>. <Link href="/panduan">Panduan pasang di HP</Link>.{["pelaksana", "kasi", "kasubdit"].includes(p.peran) && <> <Link href="/faq/kelola">Kelola FAQ</Link>.</>}</p>
      <Keluar />
      <p className="redup kecil">HARMONI versi {versi}</p>
    </div>
  );
}
