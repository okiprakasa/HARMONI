import type { Metadata } from "next";
import { KartuMulai } from "@/komponen/bantuan";
import Link from "next/link";
import { kalimatBatas, Tanda } from "@/komponen/tanda";
import { dataDasbor } from "@/lib/layanan/dasbor";
import { wajibPeran } from "@/lib/sesi";
import { STATUS } from "@/lib/status";
export const metadata: Metadata = { title: "Dasbor" };
const angka = (n: number | null) => (n === null ? "Belum ada" : n.toLocaleString("id-ID"));
export default async function Dasbor() {
  const p = await wajibPeran("kasi", "kasubdit", "direktur");
  const d = await dataDasbor(p);
  return (
    <div className="tumpuk dasbor">
      <KartuMulai />
      <div className="rapat">
        <h1>Dasbor{p.peran === "kasi" ? ` ${p.seksi}` : ""}</h1>
        <p>{d.aktif.length} berkas berjalan. <span className={d.lewat ? "tanda lewat" : ""}>{d.lewat} lewat batas</span>, <span className={d.mendekati ? "tanda mendekati" : ""}>{d.mendekati} mendekati batas</span>, {d.dataLewat} dengan batas data pemohon terlewat.</p>
      </div>
      <div className="dua">
        <section className="lembar">
          <h2>Jumlah dan rata-rata hari kerja per tahap</h2>
          <div className="gulir"><table>
            <thead><tr><th>Tahap</th><th className="angka">Berkas</th><th className="angka">Rata-rata hari</th></tr></thead>
            <tbody>{d.tahap.map((t) => <tr key={t.tahap}><td>{t.nama}</td><td className="angka">{t.jumlah}</td><td className="angka">{["terbit", "ditolak"].includes(t.tahap) ? "" : angka(t.rata)}</td></tr>)}</tbody>
          </table></div>
          <p className="redup kecil" style={{ marginTop: 12 }}>Rata-rata waktu di laboratorium: {d.rataLab === null ? "belum ada berkas yang diuji" : `${angka(d.rataLab)} hari kerja dari ${d.jumlahLab} berkas`}. Berkas yang masih berjalan ikut dihitung sampai hari ini.</p>
        </section>
        <section className="lembar">
          <h2>Beban per pelaksana</h2>
          <div className="gulir"><table>
            <thead><tr><th>Pelaksana</th><th className="angka">Berjalan</th><th className="angka">Mendekati</th><th className="angka">Lewat</th></tr></thead>
            <tbody>{d.beban.map((b) => <tr key={b.id}><td>{b.nama}</td><td className="angka">{b.aktif}</td><td className="angka">{b.mendekati}</td><td className="angka">{b.lewat}</td></tr>)}</tbody>
          </table></div>
        </section>
      </div>
      <section className="lembar">
        <h2>Berkas berjalan, yang paling mendesak di atas</h2>
        {d.aktif.length ? <Tabel isi={d.aktif.slice(0, 10)} /> : <p className="redup">Tidak ada berkas yang sedang berjalan.</p>}
        {d.aktif.length > 10 && <details className="tanya"><summary>{d.aktif.length - 10} berkas lainnya</summary><Tabel isi={d.aktif.slice(10)} /></details>}
      </section>
    </div>
  );
}
const Tabel = ({ isi }: { isi: Awaited<ReturnType<typeof dataDasbor>>["aktif"] }) => (
  <div className="gulir">
    <table className="lipat">
      <thead><tr><th>Permohonan</th><th>Status</th><th>Pelaksana</th><th className="angka">Hari menurut acuan</th><th className="angka">Hari sejak lengkap</th><th className="angka">Hari di lab</th><th>Batas</th></tr></thead>
      <tbody>
        {isi.map(({ b, h }) => (
          <tr key={b.id}>
            <td data-nama="Permohonan"><span><Link href={`/permohonan/${b.id}`} prefetch={false}>{b.nama_barang}</Link><br /><span className="redup kecil">{b.id_nadine}</span></span></td>
            <td data-nama="Status">{STATUS[b.status].nama}</td><td data-nama="Pelaksana">{b.pelaksana?.nama ?? "Belum dibagikan"}</td>
            <td className="angka layar-lebar" data-nama="Hari menurut acuan">{h.hari}</td><td className="angka layar-lebar" data-nama="Hari sejak lengkap">{h.total}</td><td className="angka layar-lebar" data-nama="Hari di lab">{h.lab}</td>
            <td data-nama="Batas"><span><Tanda h={h} /><br /><span className="redup kecil">{kalimatBatas(h)}</span><span className="redup kecil layar-hp"><br />{h.hari} hari menurut acuan, {h.total} sejak lengkap, {h.lab} di lab</span></span></td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
