import type { Metadata } from "next";
import { KartuMulai } from "@/komponen/bantuan";
import Link from "next/link";
import { KotakCari } from "@/komponen/kotak-cari";
import { TabCari } from "@/komponen/tab-cari";
import { kerjaTu, type KerjaTu } from "@/lib/layanan/kerja-tu";
import { cari } from "@/lib/layanan/tampil";
import { wajibPeran } from "@/lib/sesi";
import { KLASBAR } from "@/lib/status";
export const metadata: Metadata = { title: "Cari" };
export default async function Cari() {
  const p = await wajibPeran(...KLASBAR, "ptsp");
  const [awal, kerja] = await Promise.all([cari("", p, 15), p.peran === "tu" ? kerjaTu() : null]);
  return (
    <div className="tumpuk">
      <KartuMulai />
      {p.peran !== "ptsp" && <TabCari kini="/cari" />}
      <h1 className="sr">Cari</h1>
      <KotakCari awal={awal} bantu="ID Nadine, nama perusahaan, nama barang, atau nomor PKSI. Hasil muncul saat Anda mengetik.">
        {kerja && (kerja.berkas.length > 0 || kerja.akun > 0 || kerja.dokumen > 0) && (
          <section className="rapat">
            <h2>Perlu dilanjutkan TU</h2>
            {(kerja.akun > 0 || kerja.dokumen > 0) && <p>{[kerja.dokumen && `${kerja.dokumen} unggahan importir belum dicatat di Nadine`, kerja.akun && `${kerja.akun} pengajuan akun menunggu`].filter(Boolean).join(", ")}. <Link href="/importir">Buka halaman Importir</Link></p>}
            {kerja.berkas.length > 0 && <Kerja isi={kerja.berkas.slice(0, 8)} />}
            {kerja.berkas.length > 8 && <details className="tanya"><summary>{kerja.berkas.length - 8} berkas lainnya</summary><Kerja isi={kerja.berkas.slice(8)} /></details>}
          </section>
        )}
      </KotakCari>
    </div>
  );
}
const Kerja = ({ isi }: { isi: KerjaTu[] }) => (
  <ul className="daftar">
    {isi.map((b, i) => (
      <li key={`${b.id}-${i}`}><Link className="butir dua-kolom" href={`/permohonan/${b.id}`} prefetch={false}><div>{b.nama_barang}<div className="redup kecil">{b.id_nadine}</div></div><div className="kecil">{b.perlu}</div></Link></li>
    ))}
  </ul>
);
