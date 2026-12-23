import type { Metadata } from "next";
import Link from "next/link";
import { BarisHari, JadwalPiket, type HariPiket } from "@/komponen/tiket";
import { tambahHariKalender } from "@/lib/hari-kerja";
import { pelaksanaAktif } from "@/lib/layanan/seksi";
import { jadwalMinggu } from "@/lib/layanan/tiket";
import { wajibPeran } from "@/lib/sesi";
import { hariIni, tanggalSah, tglHari, tglPanjang } from "@/lib/waktu";
export const metadata: Metadata = { title: "Jadwal piket" };
export default async function Piket({ searchParams }: { searchParams: Promise<{ minggu?: string | string[] }> }) {
  const p = await wajibPeran("pelaksana", "kasi", "kasubdit");
  const { minggu } = await searchParams;
  const h = hariIni();
  const [{ senin, hari }, pelaksana] = await Promise.all([jadwalMinggu(typeof minggu === "string" && tanggalSah(minggu) ? minggu : h), pelaksanaAktif()]);
  const baris: HariPiket[] = hari.map((x) => ({ ...x, nama: tglHari(x.tanggal), terkunci: x.tanggal < h, petugas: x.petugas?.aktif || x.tanggal < h ? x.petugas && { id: x.petugas.id, nama: x.petugas.nama } : null }));
  return (
    <div className="tumpuk sempit">
      <div className="rapat"><h1>Jadwal piket</h1><p className="redup">{tglPanjang(senin)} sampai {tglPanjang(hari[4]!.tanggal)}. Petugas piket menerima pertanyaan PTSP pada hari itu. Pertanyaan pada hari libur masuk ke petugas hari kerja berikutnya.</p></div>
      <nav className="baris" aria-label="Pilih minggu"><Link className="tombol" href={`/tiket/piket?minggu=${tambahHariKalender(senin, -7)}`}>Minggu sebelumnya</Link><Link className="tombol" href={`/tiket/piket?minggu=${tambahHariKalender(senin, 7)}`}>Minggu berikutnya</Link></nav>
      {p.peran === "kasi" ? <JadwalPiket key={senin} hari={baris} pelaksana={pelaksana} /> : <section className="lembar tumpuk">{baris.map((x) => <BarisHari key={x.tanggal} h={x} />)}</section>}
      <p><Link href="/tiket">Kembali ke Tanya analis</Link></p>
    </div>
  );
}
