import type { Metadata } from "next";
import Link from "next/link";
import { PutusanRingkasan } from "@/komponen/putusan-ringkasan";
import { db } from "@/lib/db";
import { PEMBACA } from "@/lib/layanan/kajian";
import { ringkasanMenunggu } from "@/lib/layanan/ringkasan";
import { rapiPos } from "@/lib/pustaka/aturan";
import { wajibPeran } from "@/lib/sesi";
export const metadata: Metadata = { title: "Ringkasan untuk PTSP" };
export default async function Ringkasan() {
  const p = await wajibPeran(...PEMBACA), penyetuju = ["kasi", "kasubdit"].includes(p.peran);
  const [tunggu, semua] = await Promise.all([
    db.ringkasan.findMany({ where: ringkasanMenunggu, include: { kajian: { select: { nama_barang: true } } }, orderBy: { id: "asc" } }),
    db.ringkasan.findMany({ where: { status: "tayang", kajian: { dibatalkan_pada: null } }, orderBy: { pos: "asc" }, select: { id: true, kajian_id: true, jenis_barang: true, pos: true } }),
  ]);
  return (
    <div className="tumpuk" style={{ maxWidth: 860 }}>
      <div className="rapat"><h1>Ringkasan untuk PTSP</h1><p>Hanya ini yang dilihat PTSP dari pustaka: jenis barang, pos, dan alasan singkat. Ringkasannya ditulis di lembar kajian.</p></div>
      <section className="lembar tumpuk"><h2 style={{ margin: 0 }}>Menunggu persetujuan Kasi{tunggu.length ? ` (${tunggu.length})` : ""}</h2>{tunggu.length ? <ul className="polosan bergaris">{tunggu.map((r) => <li key={r.id} className="rapat"><PutusanRingkasan id={r.kajian_id} r={r} penyetuju={penyetuju} /><p className="kecil"><Link href={`/pustaka/${r.kajian_id}`} prefetch={false}>Buka lembar {r.kajian.nama_barang}</Link></p></li>)}</ul> : <p className="redup">Tidak ada yang menunggu.</p>}</section>
      <section className="lembar"><h2>Sedang tampil{semua.length ? ` (${semua.length})` : ""}</h2>{semua.length ? <ul className="polosan">{semua.map((r) => <li key={r.id}><Link href={`/pustaka/${r.kajian_id}`} prefetch={false}>{r.jenis_barang}</Link><span className="redup kecil"> pos {rapiPos(r.pos)}</span></li>)}</ul> : <p className="redup">Belum ada ringkasan yang tampil.</p>}</section>
      <p><Link href="/pustaka">Kembali ke pustaka</Link></p>
    </div>
  );
}
