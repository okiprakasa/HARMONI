"use client";
import { useState } from "react";
import { FormPadanan } from "./aksi-pustaka";
import { TombolKirim } from "./form-dialog";

export type ButirPadanan = { id: string; jenis: string; istilah: string; padanan: string[] };
const NAMA = { komposisi: "Komposisi", fungsi: "Fungsi", bentuk: "Bentuk", umum: "Umum" } as const;
/** Daftarnya bisa ratusan, jadi disaring sambil mengetik, baik lewat istilah bakunya maupun kata lainnya. */
export function SaringPadanan({ semua, hapus }: { semua: ButirPadanan[]; hapus: boolean }) {
  const [q, setQ] = useState(""), kata = q.trim().toLowerCase();
  const cocok = semua.filter((x) => !kata || [x.istilah, ...x.padanan].some((y) => y.toLowerCase().includes(kata)));
  return (
    <>
      <div className="isian"><label htmlFor="cari-padanan">Cari istilah</label><input id="cari-padanan" type="search" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <p className="redup kecil" role="status">{kata ? `${cocok.length} istilah cocok` : `${semua.length} istilah`}</p>
      {(Object.keys(NAMA) as (keyof typeof NAMA)[]).map((j) => {
        const isi = cocok.filter((x) => x.jenis === j);
        return isi.length > 0 && (
          <section key={j} className="lembar"><h2>{NAMA[j]}</h2>
            <table className="lipat"><thead><tr><th>Istilah baku</th><th>Kata lain</th><th><span className="sr">Tindakan</span></th></tr></thead>
              <tbody>{isi.map((x) => <tr key={x.id}><td data-nama="Istilah baku"><strong>{x.istilah}</strong></td><td data-nama="Kata lain">{x.padanan.join(", ")}</td><td data-nama="Tindakan"><div className="baris"><FormPadanan awal={x} />{hapus && <TombolKirim alamat={`/api/pustaka/padanan/${x.id}`} cara="DELETE" nama="Hapus" untuk={x.istilah} berhasil="Padanan dihapus." yakin="Hapus padanan ini? Pencarian tidak lagi menyamakan kata-kata itu." />}</div></td></tr>)}</tbody></table>
          </section>
        );
      })}
    </>
  );
}
