import type { Metadata } from "next";
import Link from "next/link";
import { TandaTiket } from "@/komponen/tanda";
import { db } from "@/lib/db";
import { jumlahUsulanFaq } from "@/lib/layanan/kerja-tu";
import { lewatTarget, namaTiket, PERAN_TIKET, petugasHariIni, SERTA_TIKET } from "@/lib/layanan/tiket";
import { ambilPengaturan } from "@/lib/pengaturan";
import { wajibPeran } from "@/lib/sesi";
import { hariIni, isi, tglPanjang, waktuLokal } from "@/lib/waktu";

export const metadata: Metadata = { title: "Tanya analis" };
const TERAKHIR = 50;
export default async function DaftarTiket() {
  const p = await wajibPeran(...PERAN_TIKET);
  const [tunggu, jawab, piket, kolom, usulan] = await Promise.all([
    db.tiket.findMany({ where: { status: "menunggu" }, include: SERTA_TIKET, orderBy: [{ batas: "asc" }, { nomor: "asc" }] }),
    db.tiket.findMany({ where: { status: { not: "menunggu" } }, include: SERTA_TIKET, orderBy: { nomor: "desc" }, take: TERAKHIR }),
    petugasHariIni(), ambilPengaturan("kolom_tampil"), ["kasi", "kasubdit"].includes(p.peran) ? jumlahUsulanFaq() : 0,
  ]);
  const ptsp = p.peran === "ptsp", tampilNama = !ptsp || kolom.ptsp.analis, h = hariIni();
  // Pelaksana melihat tiketnya sendiri lebih dulu. Kasi melihat yang tanpa petugas atau lewat target.
  const perlu = (t: (typeof tunggu)[number]) => (p.peran === "pelaksana" ? t.petugas_id === p.id : p.peran === "kasi" && (!t.petugas_id || lewatTarget(t, h)));
  const punya = tunggu.filter(perlu), lain = tunggu.filter((t) => !perlu(t));
  const daftar = (d: typeof tunggu) => (
    <ul className="daftar">
      {d.map((t) => (
        <li key={t.id}>
          <Link className="butir" href={`/tiket/${t.id}`} prefetch={false}>
            <div className="redup kecil">{namaTiket(t)}</div>
            <div><strong>{t.topik}</strong><div className="redup kecil">{waktuLokal(t.dibuat_pada)}{t.permohonan ? `, ID Nadine ${t.permohonan.id_nadine}` : ""}{tampilNama ? `, ${t.petugas?.nama ?? "dipegang Kasi"}` : ""}</div></div>
            <div><TandaTiket t={{ status: t.status, batas: isi(t.batas), lewat: lewatTarget(t, h), lanjutan: Boolean(t.dijawab_pada) }} /></div>
          </Link>
        </li>
      ))}
    </ul>
  );
  const penjawab = p.peran === "pelaksana" || p.peran === "kasi";
  return (
    <div className="tumpuk" style={{ maxWidth: 900 }}>
      <div className="baris antara"><h1>Tanya analis</h1>{ptsp && <Link className="tombol utama" href="/tiket/baru">Buat pertanyaan</Link>}</div>
      {tampilNama && (
        <p>Petugas piket {piket.tanggal === h ? "hari ini" : tglPanjang(piket.tanggal)}: <strong>{piket.petugas?.nama ?? "belum ada, tiket masuk ke Kasi"}</strong>.{!ptsp && <> <Link href="/tiket/piket">{p.peran === "kasi" ? "Atur jadwal piket" : "Lihat jadwal piket"}</Link></>}</p>
      )}
      {usulan > 0 && <p className="peringatan">{usulan} usulan FAQ menunggu persetujuan Anda. <Link href="/faq/kelola">Buka Kelola FAQ</Link></p>}
      {penjawab && <section className="rapat"><h2>Perlu Anda jawab</h2>{punya.length ? daftar(punya) : <p className="redup">Tidak ada tiket yang menunggu jawaban Anda.</p>}</section>}
      {(!penjawab || lain.length > 0) && <section className="rapat"><h2>{penjawab ? "Dipegang petugas lain" : "Menunggu jawaban"}</h2>{lain.length ? daftar(lain) : <p className="redup">Tidak ada tiket yang menunggu jawaban.</p>}</section>}
      <section className="rapat"><h2>Sudah dijawab</h2>{jawab.length ? daftar(jawab) : <p className="redup">Belum ada tiket yang dijawab.</p>}{jawab.length === TERAKHIR && <p className="redup kecil">Menampilkan {TERAKHIR} tiket terakhir.</p>}</section>
    </div>
  );
}
