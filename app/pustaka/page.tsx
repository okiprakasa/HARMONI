import type { Metadata } from "next";
import Link from "next/link";
import { BuatLembar } from "@/komponen/aksi-pustaka";
import { KotakPustaka } from "@/komponen/kotak-pustaka";
import { TabCari } from "@/komponen/tab-cari";
import { db } from "@/lib/db";
import { perluDiperiksa } from "@/lib/layanan/arsip-daftar";
import { bolehMenulis, cariPustaka, PEMBACA } from "@/lib/layanan/kajian";
import { ringkasanMenunggu } from "@/lib/layanan/ringkasan";
import { JENIS_RUJUKAN } from "@/lib/layanan/sumber";
import { wajibPeran } from "@/lib/sesi";
export const metadata: Metadata = { title: "Pustaka" };
export default async function Pustaka() {
  const p = await wajibPeran(...PEMBACA), tulis = bolehMenulis(p);
  const [awal, periksa, tunggu, tanpa] = await Promise.all([
    cariPustaka(""), tulis ? db.kajian.count({ where: perluDiperiksa }) : 0, ["kasi", "kasubdit"].includes(p.peran) ? db.ringkasan.count({ where: ringkasanMenunggu }) : 0,
    tulis ? db.permohonan.findMany({ where: { dibatalkan_pada: null, status: "terbit", kajian: null, ...(p.peran === "kasi" ? { seksi: p.seksi } : { pelaksana_id: p.id }) }, orderBy: { tanggal_pksi: "desc" }, select: { id: true, nama_barang: true, nomor_pksi: true } }) : [],
  ]);
  return (
    <div className="tumpuk">
      <TabCari kini="/pustaka" />
      <div className="baris antara"><h1>Pustaka</h1>{tulis && <div className="baris"><Link className="tombol utama" href="/pustaka/arsip">Unggah arsip</Link><Link className="tombol" href="/pustaka/baru">Tulis lembar kajian</Link></div>}</div>
      <KotakPustaka awal={awal} jenis={JENIS_RUJUKAN}>
        <ul className="baris tautan">
          {periksa > 0 && <li><Link href="/pustaka/arsip">{periksa} lembar perlu diperiksa</Link></li>}
          {tunggu > 0 && <li><Link href="/pustaka/ringkasan">{tunggu} ringkasan menunggu persetujuan</Link></li>}
          <li><Link href="/pustaka/rujukan">Rujukan dan catatan</Link></li>
          {tulis && <li><Link href="/pustaka/padanan">Padanan istilah</Link></li>}
          <li><Link href="/pustaka/ringkasan">Ringkasan untuk PTSP</Link></li>
          {p.peran === "kasi" && <li><Link href="/pustaka/tinjau">Tandai banyak kajian</Link></li>}
        </ul>
        {tanpa.length > 0 && <details className="tanya lembar"><summary>{tanpa.length} PKSI terbit belum punya lembar kajian</summary><ul className="polosan">{tanpa.slice(0, 20).map((b) => <li key={b.id} className="baris antara"><span>{b.nama_barang}<span className="redup kecil"> {b.nomor_pksi}</span></span><BuatLembar permohonan_id={b.id} gaya="tombol polos" /></li>)}</ul></details>}
      </KotakPustaka>
    </div>
  );
}
