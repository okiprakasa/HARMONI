import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AturTopik, TambahTindak } from "@/komponen/form-topik";
import { BacaIsi, DaftarTindak, NaskahTopik, TempelTopik, type ButirNaskah, type ButirTindak } from "@/komponen/topik";
import { Map3D } from "@/komponen/topik-3d";
import { db } from "@/lib/db";
import { uuidSah } from "@/lib/layanan/kajian";
import { PEMAKAI_TOPIK, terlihat } from "@/lib/layanan/topik";
import { tandaTenggat, yangDiganti, type JenisNaskah } from "@/lib/pustaka/topik";
import { wajibPeran } from "@/lib/sesi";
import { hariIni, isiAtauNull } from "@/lib/waktu";

export const metadata: Metadata = { title: "Topik" };
const HIDUP = { dibatalkan_pada: null };
export default async function SatuTopik({ params }: { params: Promise<{ id: string }> }) {
  const p = await wajibPeran(...PEMAKAI_TOPIK), { id } = await params, h = hariIni();
  const t = uuidSah(id) ? await db.topik.findFirst({ where: { id, ...terlihat(p) }, include: { pemilik: { select: { nama: true } }, naskah: { where: HIDUP, orderBy: [{ tanggal: { sort: "desc", nulls: "last" } }, { id: "desc" }] }, tindak: { where: HIDUP, orderBy: [{ tenggat: { sort: "asc", nulls: "last" } }, { id: "asc" }] } } }) : null;
  if (!t) notFound();
  const ubah = t.pemilik_id === p.id, pokok = t.naskah.map((n) => ({ ...n, tanggal: isiAtauNull(n.tanggal), tanggal_surat: isiAtauNull(n.tanggal_surat) })), ganti = yangDiganti(pokok);
  const nama = new Map(t.naskah.map((n) => [n.id, (n.nomor ?? n.hal).slice(0, 100)]));
  const naskah: ButirNaskah[] = pokok.map((n) => { const g = ganti.get(n.id); return { id: n.id, kunci: n.kunci, nomor: n.nomor, hal: n.hal, jenis: n.jenis as JenisNaskah, asal: n.asal, urgensi: n.urgensi, tanggal: n.tanggal, tanggal_surat: n.tanggal_surat, id_nadine: n.id_nadine, tag: n.tag, rujukan: n.rujukan, dibaca: Boolean(n.dibaca_pada), diganti: g ? { ...g, nama: nama.get(g.oleh)! } : null }; });
  const tindak: ButirTindak[] = t.tindak.map((x) => { const batas = isiAtauNull(x.tenggat); return { id: x.id, isi: x.isi, pelaku: x.pelaku, tenggat: batas, tanda: batas ? tandaTenggat(batas, h) : null, selesai: Boolean(x.selesai_pada), topik: { id, nama: t.nama }, naskah: x.naskah_id && nama.has(x.naskah_id) ? { id: x.naskah_id, nama: nama.get(x.naskah_id)! } : null }; });
  const terbuka = tindak.filter((x) => !x.selesai), sudah = tindak.filter((x) => x.selesai);
  return (
    <div className="tumpuk">
      <div className="kepala-topik">
        <Map3D jumlah={naskah.length} selesai={Boolean(t.selesai_pada)} />
        <div className="rapat">
          <h1>{t.nama}</h1>
          <p className="redup">{naskah.length} naskah, {terbuka.length} tindak lanjut belum selesai. {ubah ? (t.dibagikan ? "Dibagikan ke Klasbar." : "Hanya Anda yang melihat topik ini.") : `Dibagikan oleh ${t.pemilik.nama}.`}{t.selesai_pada ? " Topik ini sudah ditutup." : ""}</p>
          {t.keterangan && <p className="tulisan">{t.keterangan}</p>}
        </div>
      </div>
      {ubah && <div className="baris"><TempelTopik topik={{ id, nama: t.nama }} hariIni={h} utama /><BacaIsi id={id} hariIni={h} naskah={naskah.map(({ id, kunci, nomor, hal, dibaca }) => ({ id, kunci, nomor, hal, dibaca }))} /></div>}
      <section className="lembar tumpuk">
        <h2 style={{ margin: 0 }}>Tindak lanjut</h2>
        {terbuka.length ? <DaftarTindak butir={terbuka} ubah={ubah} /> : <p className="redup">{sudah.length ? "Semua tindak lanjut sudah selesai." : "Belum ada. Baca isi surat hasil rapat, atau catat sendiri."}</p>}
        {sudah.length > 0 && <details className="tanya"><summary>{sudah.length} sudah selesai</summary><DaftarTindak butir={sudah} ubah={ubah} /></details>}
        {ubah && <div><TambahTindak id={id} naskah={naskah.map((n) => ({ id: n.id, nama: nama.get(n.id)! }))} /></div>}
      </section>
      {naskah.length ? <NaskahTopik id={id} naskah={naskah} ubah={ubah} /> : <p className="lembar">Belum ada naskah. Salin kartunya dari Nadine, lalu tempel di sini.</p>}
      {ubah && <AturTopik topik={{ id, nama: t.nama, keterangan: t.keterangan, dibagikan: t.dibagikan, selesai: Boolean(t.selesai_pada) }} />}
    </div>
  );
}
