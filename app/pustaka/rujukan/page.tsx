import type { Metadata } from "next";
import Link from "next/link";
import { FormCatatan, FormRujukan } from "@/komponen/aksi-pustaka";
import { ButirCatatan, ButirRujukan } from "@/komponen/sumber";
import { db } from "@/lib/db";
import { bolehMenulis, PEMBACA } from "@/lib/layanan/kajian";
import { JENIS_RUJUKAN } from "@/lib/layanan/sumber";
import { wajibPeran } from "@/lib/sesi";
import { hariIni, isiAtauNull } from "@/lib/waktu";
export const metadata: Metadata = { title: "Rujukan dan catatan" };
export default async function Rujukan() {
  const p = await wajibPeran(...PEMBACA), h = hariIni(), tulis = bolehMenulis(p);
  const [rujukan, catatan] = await Promise.all([
    db.rujukan.findMany({ where: { dibatalkan_pada: null }, orderBy: { dibuat_pada: "desc" }, take: 500 }),
    db.catatan_belajar.findMany({ where: { dibatalkan_pada: null, kajian_id: null }, orderBy: { dibuat_pada: "desc" }, take: 500, include: { penulis: { select: { nama: true } } } }),
  ]);
  return (
    <div className="tumpuk" style={{ maxWidth: 860 }}>
      <div className="rapat"><h1>Rujukan dan catatan</h1><p>Ruling negara lain, keputusan HSC dan ASEAN, jurnal, buku, dan standar. Simpan tautan dan ringkasannya saja, bukan salinan karyanya.</p></div>
      <section className="lembar tumpuk"><div className="baris antara"><h2 style={{ margin: 0 }}>Rujukan</h2>{tulis && <FormRujukan jenis={Object.entries(JENIS_RUJUKAN)} hariIni={h} gaya="tombol utama" />}</div>{rujukan.length ? <ul className="polosan bergaris">{rujukan.map((r) => <ButirRujukan key={r.id} r={{ ...r, diakses: isiAtauNull(r.diakses) }} p={p} hariIni={h} />)}</ul> : <p className="redup">Belum ada rujukan.</p>}</section>
      <section className="lembar tumpuk"><div className="baris antara"><h2 style={{ margin: 0 }}>Catatan pembelajaran umum</h2>{tulis && <FormCatatan gaya="tombol" />}</div>{catatan.length ? <ul className="polosan bergaris">{catatan.map((c) => <ButirCatatan key={c.id} c={{ ...c, penulis: c.penulis.nama }} p={p} />)}</ul> : <p className="redup">Belum ada catatan. Catatan tentang satu kajian ditulis di lembar kajiannya.</p>}</section>
      <p><Link href="/pustaka">Kembali ke pustaka</Link></p>
    </div>
  );
}
