import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DaftarTag, FormCatatan, FormRujukan, PasangRujukan, Segarkan, TambahTag, TarikKajian, TulisRingkasan, UbahKeadaan, UnggahArsip, type ButirTag } from "@/komponen/aksi-pustaka";
import { DaftarDokumen } from "@/komponen/daftar-dokumen";
import { TombolKirim } from "@/komponen/form-dialog";
import { DaftarKajian } from "@/komponen/kotak-pustaka";
import { PutusanRingkasan } from "@/komponen/putusan-ringkasan";
import { ButirCatatan, ButirRujukan } from "@/komponen/sumber";
import { TandaKajian } from "@/komponen/tanda";
import { db } from "@/lib/db";
import { kaitan } from "@/lib/layanan/arsip";
import { perluDiperiksa } from "@/lib/layanan/arsip-daftar";
import { dokumenKajian } from "@/lib/layanan/ciri";
import { bolehMenulis, masaBerlaku, PEMBACA, pokokKajian, SERTA_KAJIAN, serupa, uuidSah } from "@/lib/layanan/kajian";
import { isiRingkasan } from "@/lib/layanan/ringkasan";
import { JENIS_RUJUKAN } from "@/lib/layanan/sumber";
import { ambilPengaturan } from "@/lib/pengaturan";
import { JENIS_TAG, rapiPos, type Ciri, type JenisTag } from "@/lib/pustaka/aturan";
import { wajibPeran } from "@/lib/sesi";
import { digitPos } from "@/lib/status";
import { hariIni, isi, isiAtauNull, tglPanjang } from "@/lib/waktu";
export const metadata: Metadata = { title: "Lembar kajian" };
const Lepas = ({ id }: { id: string }) => <TombolKirim alamat={`/api/pustaka/${id}/lepas`} nama="Lepaskan dari permohonan" berhasil="Lembar dilepaskan dari permohonan." yakin="Lembar ini tidak lagi membaca nomor PKSI, tanggal, dan pos dari permohonannya. Isi sendiri setelah dilepaskan." />;

export default async function Lembar({ params }: { params: Promise<{ id: string }> }) {
  const p = await wajibPeran(...PEMBACA), { id } = await params;
  const d = uuidSah(id) ? await db.kajian.findFirst({
    where: { id, dibatalkan_pada: null },
    include: { ...SERTA_KAJIAN, pos: { orderBy: { urutan: "asc" } }, tag: { orderBy: [{ jenis: "asc" }, { nilai: "asc" }] }, rujukan: { where: { dibatalkan_pada: null }, orderBy: { judul: "asc" } }, catatan: { where: { dibatalkan_pada: null }, orderBy: { dibuat_pada: "desc" }, include: { penulis: { select: { nama: true } } } }, ringkasan: true },
  }) : null;
  if (!d) notFound();
  const tulis = bolehMenulis(p), penyetuju = ["kasi", "kasubdit"].includes(p.peran);
  const [tahun, dokumen, mirip, terkait, { maks_mb }, pilihan, berikut] = await Promise.all([
    masaBerlaku(), db.dokumen.findMany({ where: dokumenKajian(d), orderBy: { diunggah_pada: "asc" }, omit: { teks: true } }), serupa({ ciri: d.ciri as Ciri, nama: d.nama_barang }, id), kaitan([id]), ambilPengaturan("berkas"),
    tulis ? db.rujukan.findMany({ where: { dibatalkan_pada: null, kajian: { none: { id } } }, orderBy: { judul: "asc" }, take: 300, select: { id: true, judul: true, penulis: true } }) : [],
    tulis && !d.permohonan ? db.kajian.findFirst({ where: { AND: [perluDiperiksa, { id: { not: id }, dibuat_pada: { lte: d.dibuat_pada } }] }, orderBy: { dibuat_pada: "desc" }, select: { id: true } }) : null,
  ]);
  const i = pokokKajian(d, tahun), h = hariIni(), jenisRujukan = Object.entries(JENIS_RUJUKAN), kait = terkait.get(id), dipilih = d.pos.find((x) => x.dipilih);
  const tag = (status: string): ButirTag[] => d.tag.filter((t) => t.status === status).map((t) => ({ id: t.id, jenis: t.jenis, namaJenis: JENIS_TAG[t.jenis as JenisTag] ?? t.jenis, nilai: t.nilai, kutipan: t.kutipan, asal: t.asal }));
  const usulan = tag("usulan"), setuju = tag("disetujui"), sibuk = dokumen.some((x) => (x.status_pindai === "menunggu" || x.status_baca === "menunggu") && x.status_pindai !== "terinfeksi" && x.status_baca !== "tidak_perlu");
  const Data = ({ isi: baris }: { isi: [string, string | null | undefined][] }) => {
    const ada = baris.filter(([, v]) => v);
    return ada.length ? <dl className="data">{ada.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : <p className="redup">Belum diisi.</p>;
  };
  return (
    <div className="tumpuk">
      {sibuk && <Segarkan />}
      <div className="rapat">
        <h1>{d.nama_barang}</h1>
        <p className="baris"><TandaKajian keadaan={i.keadaan} /><span className="redup">{[i.nomor, i.tanggal && tglPanjang(i.tanggal), i.pos && `pos ${i.pos}`].filter(Boolean).join(", ")}</span></p>
      </div>
      {i.keadaan === "diganti" && <p className="peringatan keras">Jangan dipakai sebagai acuan. {i.ganti ? <>PKSI ini diganti oleh hasil peninjauan <Link href={`/permohonan/${i.ganti.id}`}>{i.ganti.nomor_pksi}</Link>.</> : `Diganti atau dibatalkan pada ${tglPanjang(isi(d.diganti_pada!))}. ${d.diganti_alasan}`}</p>}
      {d.tinjau_pada && <p className="peringatan keras">Perlu ditinjau sejak {tglPanjang(isi(d.tinjau_pada))}. {d.tinjau_alasan}</p>}
      {i.keadaan === "kedaluwarsa" && <p className="peringatan">Masa berlakunya habis pada {tglPanjang(i.sampai!)}. Kajian ini tetap bisa dibaca sebagai referensi.</p>}
      {d.permohonan?.dibatalkan_pada && <div className="peringatan keras rapat"><p>Permohonan {d.permohonan.id_nadine} sudah dibatalkan, jadi nomor dan pos penetapannya tidak dipakai di lembar ini.</p>{tulis && <div><Lepas id={id} /></div>}</div>}
      {!d.diperiksa_pada && !d.permohonan && <p className="peringatan">Lembar ini berasal dari berkas arsip dan belum dicocokkan dengan berkas aslinya.</p>}
      {tulis && kait?.kajian && <div className="peringatan rapat"><p>Nomor PKSI atau SHPIB yang sama ada pada lembar <Link href={`/pustaka/${kait.kajian.id}`}>{kait.kajian.nama}</Link>.</p><div><TombolKirim alamat={`/api/pustaka/${id}/gabung`} isi={{ ke: kait.kajian.id }} nama="Gabungkan ke lembar itu" berhasil="Lembar digabungkan." lanjut={`/pustaka/${kait.kajian.id}`} yakin="Berkas, tag, dan catatan lembar ini dipindahkan ke lembar itu. Isian yang sudah ada di sana tidak ditimpa." /></div></div>}
      {tulis && kait?.permohonan && <div className="peringatan rapat"><p>Nomornya sama dengan permohonan <Link href={`/permohonan/${kait.permohonan.id}`}>{kait.permohonan.id_nadine}</Link>.</p><div><TombolKirim alamat={`/api/pustaka/${id}/tautkan`} isi={{ permohonan_id: kait.permohonan.id }} nama="Tautkan ke permohonan itu" berhasil="Lembar tertaut ke permohonan." yakin="Nomor PKSI, tanggal, dan pos tarif lembar ini selanjutnya dibaca dari permohonan itu." /></div></div>}
      {i.pos && dipilih && !digitPos(i.pos).startsWith(dipilih.pos) && !dipilih.pos.startsWith(digitPos(i.pos)) && <p className="peringatan">Pos yang dipilih di pertimbangan ({rapiPos(dipilih.pos)}) berbeda dengan pos penetapan ({i.pos}).</p>}
      {tulis && <div className="baris"><Link className="tombol utama" href={`/pustaka/${id}/sunting`}>Sunting lembar kajian</Link>{berikut && <Link className="tombol" href={`/pustaka/${berikut.id}`}>Periksa berikutnya</Link>}</div>}
      <div className="dua">
        <div className="tumpuk">
          {usulan.length > 0 && tulis && <section className="lembar tumpuk"><div className="rapat"><h2>Usulan tag ({usulan.length})</h2><p className="redup kecil">Dibaca dari berkas dan belum dipakai sebelum disetujui.{dokumen.some((x) => x.lewat_ocr) ? " Sebagian berasal dari hasil pindai, jadi periksa angkanya dengan berkas asli." : ""}</p></div><DaftarTag kajian_id={id} tag={usulan} /></section>}
          <section className="lembar">
            <h2>Pos yang dipertimbangkan</h2>
            {d.pos.length ? <ul className="polosan">{d.pos.map((x) => <li key={x.id} className={x.dipilih ? "pos-kajian dipilih" : "pos-kajian"}><p><strong>{rapiPos(x.pos)}</strong> <span className={x.dipilih ? "tanda selesai" : "tanda biasa"}>{x.dipilih ? "Dipilih" : "Tidak dipilih"}</span></p>{x.uraian && <p className="redup kecil">{x.uraian}</p>}<p className="tulisan">{x.alasan}</p></li>)}</ul> : <p className="redup">Belum diisi. Catat juga pos yang tidak dipilih dan alasannya.</p>}
          </section>
          <section className="lembar"><h2>Pembelajaran</h2><Data isi={[["Titik kritis", d.titik_kritis], ["Mudah keliru", d.mudah_keliru]]} /></section>
          <section className="lembar"><h2>Barang</h2><Data isi={[["Bentuk", d.bentuk], ["Komposisi dan kadar", d.komposisi], ["Fungsi", d.fungsi], ["Proses", d.proses], ["Kemasan", d.kemasan]]} /></section>
          <section className="lembar"><h2>Klasifikasi dan bukti</h2><Data isi={[["Nomor PKSI", i.nomor], ["Berlaku sampai", i.sampai && tglPanjang(i.sampai)], ["Pos tarif", i.pos], ["KUMHS", d.kumhs], ["Catatan bagian, bab, atau subpos", d.catatan_pos], ["SHPIB", i.shpib.join(", ")], ["Data teknis", d.data_teknis]]} /></section>
          <section className="lembar tumpuk"><h2 style={{ margin: 0 }}>Catatan pembelajaran</h2>{d.catatan.length ? <ul className="polosan">{d.catatan.map((c) => <ButirCatatan key={c.id} c={{ ...c, penulis: c.penulis.nama }} p={p} />)}</ul> : <p className="redup">Belum ada catatan.</p>}{tulis && <div><FormCatatan kajian_id={id} /></div>}</section>
        </div>
        <div className="tumpuk">
          <section className="rapat"><h2>Kajian serupa</h2>{mirip.length ? <DaftarKajian isi={mirip} banding={id} /> : <p className="lembar redup">Belum ada yang serupa. Lengkapi komposisi, fungsi, dan pos supaya lebih mudah dicocokkan.</p>}</section>
          <section className="lembar tumpuk">
            <h2 style={{ margin: 0 }}>Berkas</h2>
            {dokumen.length ? <DaftarDokumen dokumen={dokumen} id={p.id} internal bisaTarik={(x) => x.pemilik_id === p.id || (p.peran === "kasi" && !x.permohonan_id)} bacaUlang={tulis ? id : undefined} /> : <p className="redup">Belum ada berkas.</p>}
            {d.permohonan && <p className="kecil"><Link href={`/permohonan/${d.permohonan.id}`}>Buka permohonan {d.permohonan.id_nadine}</Link></p>}
            {tulis && <details className="tanya"><summary>Tambah berkas arsip</summary><UnggahArsip kajian_id={id} maks={maks_mb} /></details>}
          </section>
          <section className="lembar tumpuk"><h2 style={{ margin: 0 }}>Tag</h2>{setuju.length ? tulis ? <><p>{setuju.map((t) => t.nilai).join(", ")}</p><details className="tanya"><summary>Buang tag yang keliru</summary><DaftarTag kajian_id={id} tag={setuju} sudah /></details></> : <p>{setuju.map((t) => t.nilai).join(", ")}</p> : <p className="redup">Belum ada tag yang disetujui.</p>}{tulis && <div><TambahTag id={id} jenis={Object.entries(JENIS_TAG)} /></div>}</section>
          <section className="lembar tumpuk"><h2 style={{ margin: 0 }}>Rujukan</h2>{d.rujukan.length ? <ul className="polosan">{d.rujukan.map((r) => <ButirRujukan key={r.id} r={{ ...r, diakses: isiAtauNull(r.diakses) }} p={p} lepas={tulis ? id : undefined} hariIni={h} />)}</ul> : <p className="redup">Belum ada rujukan.</p>}{tulis && <div className="baris"><FormRujukan jenis={jenisRujukan} hariIni={h} kajian_id={id} />{pilihan.length > 0 && <PasangRujukan id={id} pilihan={pilihan.map((r) => [r.id, `${r.judul}, ${r.penulis}`.slice(0, 120)])} />}</div>}</section>
          <section className="lembar tumpuk"><h2 style={{ margin: 0 }}>Ringkasan untuk PTSP</h2>{d.ringkasan ? <PutusanRingkasan id={id} r={d.ringkasan} penyetuju={penyetuju} /> : <p className="redup">Belum ditulis. PTSP belum melihat apa pun dari kajian ini.</p>}{tulis && <div><TulisRingkasan id={id} ada={Boolean(d.ringkasan)} awal={d.ringkasan ? isiRingkasan(d.ringkasan) : { jenis_barang: "", pos: i.pos ?? "", alasan: "" }} /></div>}</section>
          {tulis && <section className="lembar tumpuk"><h2 style={{ margin: 0 }}>Keadaan</h2><UbahKeadaan id={id} hariIni={h} diganti={Boolean(d.diganti_pada)} tinjau={Boolean(d.tinjau_pada)} />{d.permohonan && !d.permohonan.dibatalkan_pada && <div><Lepas id={id} /></div>}{(!d.permohonan || d.permohonan.dibatalkan_pada) && <div><TarikKajian id={id} /></div>}</section>}
        </div>
      </div>
      <p><Link href="/pustaka">Kembali ke pustaka</Link></p>
    </div>
  );
}
