import type { Metadata } from "next";
import { TombolKirim } from "@/komponen/form-dialog";
import { SuntingFaq } from "@/komponen/sunting-faq";
import { db } from "@/lib/db";
import { skemaFaq } from "@/lib/layanan/faq";
import { wajibPeran } from "@/lib/sesi";
import { isi, tglPanjang } from "@/lib/waktu";
export const metadata: Metadata = { title: "Kelola FAQ" };
export default async function Kelola() {
  const p = await wajibPeran("pelaksana", "kasi", "kasubdit");
  const semua = await db.faq.findMany({ where: { diarsipkan: null }, orderBy: { urutan: "asc" } });
  const topik = [...new Set(semua.map((f) => f.topik))];
  const penyetuju = p.peran !== "pelaksana";
  const menunggu = semua.filter((f) => f.status === "menunggu" || f.usulan);
  return (
    <div className="tumpuk" style={{ maxWidth: 860 }}>
      <div className="baris antara"><h1>Kelola FAQ</h1><SuntingFaq topik={topik} /></div>
      <section className="lembar tumpuk">
        <h2 style={{ margin: 0 }}>Menunggu persetujuan Kasi</h2>
        {!menunggu.length && <p className="redup">Tidak ada yang menunggu.</p>}
        {menunggu.map((f) => {
          const u = f.usulan ? skemaFaq.parse(f.usulan) : f;
          return (
            <article key={f.id} className="rapat">
              <h3>{u.pertanyaan}</h3><p style={{ whiteSpace: "pre-line" }}>{u.jawaban}</p><p className="redup kecil">Dasar: {u.dasar}. Topik: {u.topik}.{u.catatan ? ` Catatan: ${u.catatan}` : ""}</p>
              {f.usulan && <details className="tanya"><summary>Isi yang sedang tayang</summary><div className="jawab"><p>{f.pertanyaan}</p><p>{f.jawaban}</p><p className="redup kecil">Dasar: {f.dasar}</p></div></details>}
              {penyetuju && <div className="baris"><TombolKirim gaya="tombol" alamat={`/api/faq/${f.id}/setujui`} isi={{ setuju: true }} nama="Setujui dan tayangkan" berhasil="FAQ sudah tayang." /><TombolKirim alamat={`/api/faq/${f.id}/setujui`} isi={{ setuju: false }} nama="Kembalikan" berhasil="Usulan dikembalikan." /></div>}
            </article>
          );
        })}
      </section>
      <section className="lembar">
        <h2>Semua FAQ</h2>
        <table className="lipat">
          <thead><tr><th>Pertanyaan</th><th>Keadaan</th><th>Dimutakhirkan</th><th><span className="sr">Tindakan</span></th></tr></thead>
          <tbody>
            {semua.map((f) => (
              <tr key={f.id}>
                <td data-nama="Pertanyaan"><span>{f.pertanyaan}<br /><span className="redup kecil">{f.topik}{f.catatan ? `. Catatan: ${f.catatan}` : ""}</span></span></td>
                <td data-nama="Keadaan">{{ tayang: "Tayang", menunggu: "Menunggu", draf: "Dikembalikan" }[f.status]}</td><td data-nama="Dimutakhirkan">{tglPanjang(isi(f.mutakhir))}</td>
                <td data-nama="Tindakan"><div className="baris"><SuntingFaq id={f.id} topik={topik} awal={f.usulan ? skemaFaq.parse(f.usulan) : f} />{penyetuju && <TombolKirim alamat={`/api/faq/${f.id}/arsip`} nama="Arsipkan" berhasil="FAQ diarsipkan." yakin="Arsipkan FAQ ini? FAQ tidak lagi tampil untuk umum." />}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
