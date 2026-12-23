import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { UnggahDokumen } from "@/komponen/aksi-berkas";
import { DaftarDokumen } from "@/komponen/daftar-dokumen";
import { GarisJejak } from "@/komponen/garis-jejak";
import { RincianLuar } from "@/komponen/rincian-luar";
import { db } from "@/lib/db";
import { dokumenTerlihat } from "@/lib/layanan/dokumen";
import { permintaanAktif, satuPermohonanSaya } from "@/lib/layanan/importir";
import { saringLuar } from "@/lib/layanan/tampil";
import { ambilLibur, ambilPengaturan } from "@/lib/pengaturan";
import { wajibPeran } from "@/lib/sesi";
import { KEPUTUSAN } from "@/lib/status";
import { hariIni, isi, tglPanjang } from "@/lib/waktu";
export const metadata: Metadata = { title: "Permohonan" };
export default async function SatuPermohonan({ params }: { params: Promise<{ id: string }> }) {
  const p = await wajibPeran("importir");
  const b = await satuPermohonanSaya(p, (await params).id);
  if (!b) notFound();
  const [kolom, libur, { maks_mb }, saring] = await Promise.all([ambilPengaturan("kolom_tampil"), ambilLibur(), ambilPengaturan("berkas"), dokumenTerlihat(p)]);
  const luar = saringLuar(b, kolom.importir, libur);
  const minta = permintaanAktif(b);
  const dokumen = await db.dokumen.findMany({ where: { permohonan_id: b.id, ...saring }, orderBy: { diunggah_pada: "asc" }, omit: { teks: true } });
  const keputusan = dokumen.filter((d) => KEPUTUSAN[d.jenis]), unggahan = dokumen.filter((d) => !KEPUTUSAN[d.jenis]);
  const lewat = minta && isi(minta.batas) < hariIni();
  return (
    <div className="tumpuk sempit">
      <div className="rapat"><h1>{luar.barang ?? `Permohonan ${luar.id_nadine}`}</h1><p className="redup">ID Nadine {luar.id_nadine}. Tahap sekarang: {luar.tahap}.</p></div>
      {minta && (
        <section className="lembar rapat">
          <h2>Data tambahan diminta</h2>
          <p>Surat nomor {minta.nomor} tanggal {tglPanjang(isi(minta.tanggal))}. {lewat ? <>Batas penyampaian sudah lewat pada <strong>{tglPanjang(isi(minta.batas))}</strong>. Berkas masih bisa diunggah, tetapi keputusannya ada pada analis.</> : <>Sampaikan paling lambat <strong>{tglPanjang(isi(minta.batas))}</strong>.</>} Data yang diminta tercantum dalam surat.</p>
          <div><UnggahDokumen id={b.id} maks={maks_mb} utama nama="Unggah data tambahan" /></div>
          <p className="redup kecil">Data dinyatakan lengkap setelah diperiksa analis, bukan saat diunggah.</p>
        </section>
      )}
      {!keputusan.length && kolom.importir.dokumen && ["terbit", "ditolak"].includes(b.status) && <section className="lembar rapat"><h2>Keputusan</h2><p>{b.status === "terbit" ? "PKSI sudah terbit" : "Permohonan sudah diputus"}, tetapi berkasnya belum tersedia di sini. Tanyakan kepada petugas PTSP bila Anda membutuhkannya sekarang.</p></section>}
      {keputusan.length > 0 && <section className="lembar"><h2>Keputusan</h2><DaftarDokumen dokumen={keputusan} id={p.id} bisaTarik={() => false} /></section>}
      <section className="lembar"><h2>Garis jejak</h2><GarisJejak titik={luar.jejak} /><RincianLuar d={luar} /></section>
      {unggahan.length > 0 && <section className="lembar"><h2>Unggahan Anda</h2><DaftarDokumen dokumen={unggahan} id={p.id} bisaTarik={(d) => Boolean(minta) && !d.dicatat_di_nadine} /></section>}
      <p><Link href="/saya">Kembali ke daftar permohonan</Link></p>
    </div>
  );
}
