import type { Metadata } from "next";
import { FormLibur } from "@/komponen/form-admin";
import { TombolKirim } from "@/komponen/form-dialog";
import { db } from "@/lib/db";
import { tahunLiburKosong } from "@/lib/pengaturan";
import { wajibPeran } from "@/lib/sesi";
import { hariIni, isi, tglPanjang } from "@/lib/waktu";
export const metadata: Metadata = { title: "Hari libur" };
export default async function Libur() {
  await wajibPeran("admin");
  const [libur, kosong] = await Promise.all([db.hari_libur.findMany({ orderBy: { tanggal: "desc" } }), tahunLiburKosong()]);
  const tahun = [...new Set(libur.map((l) => isi(l.tanggal).slice(0, 4)))];
  return (
    <div className="tumpuk sempit">
      <div className="baris antara"><h1>Hari libur</h1><FormLibur tahun={Number(hariIni().slice(0, 4))} /></div>
      {kosong.length > 0 && <p className="peringatan">Tahun {kosong.join(" dan ")} belum diisi. Isi hari libur nasional dan cuti bersama sesuai SKB 3 Menteri.</p>}
      {tahun.map((t) => (
        <section key={t} className="lembar">
          <h2>{t}</h2>
          <table className="lipat"><thead><tr><th>Tanggal</th><th>Keterangan</th><th>Jenis</th><th><span className="sr">Tindakan</span></th></tr></thead>
            <tbody>{libur.filter((l) => isi(l.tanggal).startsWith(t)).map((l) => <tr key={isi(l.tanggal)}><td data-nama="Tanggal">{tglPanjang(isi(l.tanggal))}</td><td data-nama="Keterangan">{l.keterangan}</td><td data-nama="Jenis">{l.jenis === "nasional" ? "Libur nasional" : "Cuti bersama"}</td><td data-nama="Tindakan"><TombolKirim alamat="/api/libur" cara="DELETE" isi={{ tanggal: isi(l.tanggal) }} nama="Hapus" berhasil="Hari libur dihapus." yakin={`Hapus ${l.keterangan}? Hitungan hari kerja akan berubah.`} /></td></tr>)}</tbody></table>
        </section>
      ))}
    </div>
  );
}
