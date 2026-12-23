import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TandaKajian } from "@/komponen/tanda";
import { db } from "@/lib/db";
import { masaBerlaku, PEMBACA, pokokKajian, SERTA_KAJIAN, uuidSah } from "@/lib/layanan/kajian";
import { kemiripan, rapiPos, ratakan, type Ciri } from "@/lib/pustaka/aturan";
import { wajibPeran } from "@/lib/sesi";
import { tglPanjang } from "@/lib/waktu";
export const metadata: Metadata = { title: "Bandingkan kajian" };
export default async function Bandingkan({ searchParams }: { searchParams: Promise<{ a?: string; b?: string; beda?: string }> }) {
  await wajibPeran(...PEMBACA);
  const { a = "", b = "", beda } = await searchParams;
  if (!uuidSah(a) || !uuidSah(b) || a === b) notFound();
  const [isi, tahun] = await Promise.all([db.kajian.findMany({ where: { id: { in: [a, b] }, dibatalkan_pada: null }, include: { ...SERTA_KAJIAN, pos: { orderBy: { urutan: "asc" } } } }), masaBerlaku()]);
  const dua = [a, b].map((id) => isi.find((x) => x.id === id));
  if (!dua[0] || !dua[1]) notFound();
  const pasang = dua.map((d) => ({ d: d!, i: pokokKajian(d!, tahun) })) as [Satu, Satu];
  const pos = [...new Set(pasang.flatMap(({ d }) => d.pos.map((x) => x.pos)))].sort();
  const posDari = (s: Satu, kode: string) => { const x = s.d.pos.find((y) => y.pos === kode); return x && `${x.dipilih ? "Dipilih" : "Tidak dipilih"}. ${x.alasan}`; };
  const baris: [string, (s: Satu) => string | null | undefined][] = [
    ["Pos tarif", (s) => s.i.pos], ["Komposisi dan kadar", (s) => s.d.komposisi], ["Bentuk", (s) => s.d.bentuk], ["Fungsi", (s) => s.d.fungsi], ["Proses", (s) => s.d.proses], ["Kemasan", (s) => s.d.kemasan], ["KUMHS", (s) => s.d.kumhs],
    ["Catatan bagian, bab, atau subpos", (s) => s.d.catatan_pos], ...pos.map((k): [string, (s: Satu) => string | null | undefined] => [`Pertimbangan pos ${rapiPos(k)}`, (s) => posDari(s, k)]),
    ["Titik kritis", (s) => s.d.titik_kritis], ["Mudah keliru", (s) => s.d.mudah_keliru], ["Data teknis", (s) => s.d.data_teknis],
  ];
  const semua = baris.map(([nama, ambil]) => ({ nama, kiri: ambil(pasang[0]), kanan: ambil(pasang[1]) })).filter((x) => x.kiri || x.kanan).map((x) => ({ ...x, beda: ratakan(x.kiri ?? "") !== ratakan(x.kanan ?? "") }));
  const tampil = beda ? semua.filter((x) => x.beda) : semua, { alasan } = kemiripan(pasang[0].d.ciri as Ciri, pasang[1].d.ciri as Ciri), jumlah = semua.filter((x) => x.beda).length;
  return (
    <div className="tumpuk">
      <div className="rapat"><h1>Bandingkan kajian</h1>{alasan.length > 0 && <p>Mirip karena {alasan.join(", ")}.</p>}<p className="kecil">{beda ? <Link href={`/pustaka/bandingkan?a=${a}&b=${b}`}>Tampilkan semua kolom</Link> : jumlah > 0 && jumlah < semua.length && <Link href={`/pustaka/bandingkan?a=${a}&b=${b}&beda=1`}>Tampilkan yang berbeda saja ({jumlah})</Link>}</p></div>
      <section className="lembar banding">
        <div className="pasang kepala-banding">{pasang.map(({ d, i }) => <div key={d.id}><h2><Link href={`/pustaka/${d.id}`}>{d.nama_barang}</Link></h2><p className="kecil"><TandaKajian keadaan={i.keadaan} /> <span className="redup">{[i.nomor, i.tanggal && tglPanjang(i.tanggal)].filter(Boolean).join(", ")}</span></p></div>)}</div>
        {tampil.map((x) => (
          <div key={x.nama} className={x.beda ? "baris-banding beda" : "baris-banding"}>
            <h3>{x.nama} <span className={x.beda ? "tanda mendekati" : "tanda biasa"}>{x.beda ? "Berbeda" : "Sama"}</span></h3>
            <div className="pasang">{[x.kiri, x.kanan].map((v, n) => <div key={n}><span className="redup kecil nama-hp">{pasang[n]!.d.nama_barang}</span><p className={v ? "tulisan" : "redup"}>{v || "Tidak dicatat"}</p></div>)}</div>
          </div>
        ))}
        {!semua.length && <p className="redup">Kedua lembar belum diisi.</p>}
      </section>
      <p><Link href={`/pustaka/${a}`}>Kembali ke lembar kajian</Link></p>
    </div>
  );
}
type Satu = { d: Awaited<ReturnType<typeof db.kajian.findMany<{ include: typeof SERTA_KAJIAN & { pos: true } }>>>[number]; i: ReturnType<typeof pokokKajian> };
