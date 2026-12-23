import type { Metadata } from "next";
import Link from "next/link";
import { FormPadanan } from "@/komponen/aksi-pustaka";
import { TombolKirim } from "@/komponen/form-dialog";
import { db } from "@/lib/db";
import { wajibPeran } from "@/lib/sesi";
export const metadata: Metadata = { title: "Padanan istilah" };
const NAMA = { komposisi: "Komposisi", fungsi: "Fungsi", bentuk: "Bentuk", umum: "Umum" } as const;
export default async function Padanan() {
  const p = await wajibPeran("pelaksana", "kasi", "admin");
  const semua = await db.padanan_istilah.findMany({ orderBy: { istilah: "asc" } });
  return (
    <div className="tumpuk" style={{ maxWidth: 860 }}>
      <div className="baris antara"><h1>Padanan istilah</h1><FormPadanan /></div>
      <p>Kata yang artinya sama dianggap satu saat mencari, mengusulkan tag, dan menilai kemiripan.</p>
      {(Object.keys(NAMA) as (keyof typeof NAMA)[]).map((j) => {
        const isi = semua.filter((x) => x.jenis === j);
        return isi.length > 0 && (
          <section key={j} className="lembar"><h2>{NAMA[j]}</h2>
            <table className="lipat"><thead><tr><th>Istilah baku</th><th>Kata lain</th><th><span className="sr">Tindakan</span></th></tr></thead>
              <tbody>{isi.map((x) => <tr key={x.id}><td data-nama="Istilah baku"><strong>{x.istilah}</strong></td><td data-nama="Kata lain">{x.padanan.join(", ")}</td><td data-nama="Tindakan"><div className="baris"><FormPadanan awal={x} />{p.peran !== "pelaksana" && <TombolKirim alamat={`/api/pustaka/padanan/${x.id}`} cara="DELETE" nama="Hapus" untuk={x.istilah} berhasil="Padanan dihapus." yakin="Hapus padanan ini? Pencarian tidak lagi menyamakan kata-kata itu." />}</div></td></tr>)}</tbody></table>
          </section>
        );
      })}
      <p>{p.peran === "admin" ? <Link href="/pengaturan">Kembali ke pengaturan</Link> : <Link href="/pustaka">Kembali ke pustaka</Link>}</p>
    </div>
  );
}
