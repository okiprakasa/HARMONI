import type { Metadata } from "next";
import { BERLAKU, ringkasan, susunKetentuan } from "@/lib/ketentuan";
import { ambilPengaturan } from "@/lib/pengaturan";
import { tglPanjang } from "@/lib/waktu";
export const metadata: Metadata = { title: "Ketentuan dan privasi" };

export default async function Ketentuan() {
  const [masuk, kolom] = await Promise.all([ambilPengaturan("masuk"), ambilPengaturan("kolom_tampil")]);
  const prototipe = Boolean(process.env.MODE_PROTOTIPE), bagian = susunKetentuan({ masuk, kolom, prototipe });
  return (
    <div className="tumpuk naskah-ketentuan">
      <div className="rapat"><h1>Ketentuan dan privasi</h1><p className="redup">Berlaku sejak {tglPanjang(BERLAKU)}.</p></div>
      {prototipe && <p className="peringatan">HARMONI masih diuji coba dan belum menjadi layanan resmi. Isinya data fiktif. Jangan memasukkan data atau dokumen asli.</p>}
      <section className="lembar">
        <h2>Ringkasnya</h2>
        <ul className="pokok">{ringkasan.map((t) => <li key={t}>{t}</li>)}</ul>
        <nav aria-label="Isi halaman"><ul className="tautan baris">{bagian.map((b) => <li key={b.id}><a href={`#${b.id}`}>{b.judul}</a></li>)}</ul></nav>
      </section>
      {bagian.map((b) => (
        <section className="lembar" key={b.id} id={b.id}>
          <h2>{b.judul}</h2>
          <div className="pasal">
            {b.data && <div><h3>Data yang disimpan</h3><dl className="data">{b.data.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>}
            {b.butir.map((x) => <div key={x.judul}><h3>{x.judul}</h3>{x.teks.map((t) => <p key={t}>{t}</p>)}</div>)}
          </div>
        </section>
      ))}
    </div>
  );
}
