import type { Metadata } from "next";
import Link from "next/link";
import { Segarkan, UnggahArsip } from "@/komponen/aksi-pustaka";
import { db } from "@/lib/db";
import { kaitan } from "@/lib/layanan/arsip";
import { perluDiperiksa } from "@/lib/layanan/arsip-daftar";
import { PENULIS } from "@/lib/layanan/kajian";
import { ambilPengaturan } from "@/lib/pengaturan";
import { rapiPos } from "@/lib/pustaka/aturan";
import { wajibPeran } from "@/lib/sesi";
export const metadata: Metadata = { title: "Arsip" };
const PER = 50;
export default async function Arsip({ searchParams }: { searchParams: Promise<{ hal?: string }> }) {
  await wajibPeran(...PENULIS);
  const hal = Math.max(1, Math.min(1000, Number((await searchParams).hal) || 1));
  const [{ maks_mb }, jumlah, daftar, antre] = await Promise.all([
    ambilPengaturan("berkas"), db.kajian.count({ where: perluDiperiksa }),
    db.kajian.findMany({
      where: perluDiperiksa, orderBy: { dibuat_pada: "desc" }, skip: (hal - 1) * PER, take: PER,
      select: { id: true, nama_barang: true, nomor_pksi: true, pos_tarif: true, diperiksa_pada: true, permohonan: { select: { nomor_pksi: true } }, dokumen: { where: { dibatalkan_pada: null }, select: { nama_berkas: true, status_baca: true, status_pindai: true, lewat_ocr: true } }, tag: { where: { status: "usulan" }, select: { jenis: true, nilai: true } } },
    }),
    db.dokumen.count({ where: { status_baca: "menunggu", status_pindai: { not: "terinfeksi" }, dibatalkan_pada: null } }),
  ]);
  const terkait = await kaitan(daftar.map((d) => d.id));
  const hasilBaca = (d: (typeof daftar)[number]) => {
    const b = d.dokumen;
    if (b.some((x) => x.status_pindai === "terinfeksi")) return <span className="tanda lewat">Mengandung virus</span>;
    if (b.some((x) => x.status_baca === "gagal")) return <span className="tanda lewat">Tidak terbaca</span>;
    if (b.some((x) => x.status_baca === "menunggu")) return <span className="tanda biasa">Sedang dibaca</span>;
    if (b.some((x) => x.lewat_ocr)) return <span className="tanda mendekati">Dari hasil pindai, periksa angkanya</span>;
    return b.length ? <span className="tanda selesai">Terbaca</span> : <span className="tanda biasa">Tanpa berkas</span>;
  };
  return (
    <div className="tumpuk">
      {antre > 0 && <Segarkan />}
      <div className="rapat"><h1>Unggah arsip</h1><p>Berkas dibaca di server ini, lalu HARMONI mengusulkan tag. Berkas yang sama tidak disimpan dua kali.</p></div>
      <section className="lembar" style={{ maxWidth: 800 }}><UnggahArsip maks={maks_mb} /></section>
      <section className="lembar">
        <h2>Daftar periksa{jumlah ? ` (${jumlah})` : ""}</h2>
        {antre > 0 && <p className="redup kecil" role="status">{antre} berkas masih menunggu dibaca. Daftar ini memperbarui diri.</p>}
        {daftar.length ? (
          <table className="lipat">
            <thead><tr><th>Lembar</th><th>Hasil baca</th><th>Nomor PKSI dan pos</th><th>Usulan tag</th></tr></thead>
            <tbody>{daftar.map((d) => {
              const nomor = d.permohonan?.nomor_pksi ?? d.nomor_pksi ?? d.tag.find((t) => t.jenis === "nomor_pksi")?.nilai, pos = d.pos_tarif ? rapiPos(d.pos_tarif) : d.tag.filter((t) => t.jenis === "pos_hs").slice(0, 3).map((t) => t.nilai).join(", "), kait = terkait.get(d.id);
              return (
                <tr key={d.id}>
                  <td data-nama="Lembar"><span><Link href={`/pustaka/${d.id}`} prefetch={false}>{d.nama_barang}</Link><br /><span className="redup kecil">{d.dokumen.map((x) => x.nama_berkas).join(", ")}</span>{kait && <><br /><span className="tanda mendekati">{kait.kajian ? `Mungkin satu kasus dengan ${kait.kajian.nama}` : `Cocok dengan permohonan ${kait.permohonan!.id_nadine}`}</span></>}</span></td>
                  <td data-nama="Hasil baca">{hasilBaca(d)}</td><td data-nama="Nomor PKSI dan pos">{[nomor, pos].filter(Boolean).join(", ") || "Belum ditemukan"}</td><td data-nama="Usulan tag">{d.tag.length || "Tidak ada"}</td>
                </tr>
              );
            })}</tbody>
          </table>
        ) : <p className="redup">Semua lembar sudah diperiksa.</p>}
        {jumlah > PER && <p className="baris" style={{ marginTop: 12 }}>{hal > 1 && <Link href={`/pustaka/arsip?hal=${hal - 1}`}>Sebelumnya</Link>}<span className="redup kecil">Halaman {hal} dari {Math.ceil(jumlah / PER)}</span>{hal * PER < jumlah && <Link href={`/pustaka/arsip?hal=${hal + 1}`}>Berikutnya</Link>}</p>}
      </section>
      <p><Link href="/pustaka">Kembali ke pustaka</Link></p>
    </div>
  );
}
