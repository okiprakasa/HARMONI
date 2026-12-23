import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bagikan, BatalkanPendaftaran, BuatKode, CatatContoh, CatatHardcopy, PerbaikiNomor, PindahSeksi, TambahRujukan, UnggahDokumen } from "@/komponen/aksi-berkas";
import { BuatLembar } from "@/komponen/aksi-pustaka";
import { TempelDisposisi } from "@/komponen/disposisi";
import { DaftarDokumen } from "@/komponen/daftar-dokumen";
import { Alur3D } from "@/komponen/alur-3d";
import { Cincin, LangkahMini } from "@/komponen/langkah-mini";
import { GarisJejak } from "@/komponen/garis-jejak";
import { RincianLuar } from "@/komponen/rincian-luar";
import { DaftarKajian } from "@/komponen/kotak-pustaka";
import { PindahStatus, UrungkanStatus } from "@/komponen/status";
import { kalimatBatas, Tanda } from "@/komponen/tanda";
import { db } from "@/lib/db";
import { dekripsi } from "@/lib/kripto";
import { dokumenTerlihat } from "@/lib/layanan/dokumen";
import { bolehUrungkan, hitungan, langkahUntuk, pegangBerkas, SERTA } from "@/lib/layanan/permohonan";
import { pelaksanaAktif, pelaksanaSeksi, seksiBerkasi } from "@/lib/layanan/seksi";
import { bolehMenulis, serupaPermohonan } from "@/lib/layanan/kajian";
import { saringLuar } from "@/lib/layanan/tampil";
import { namaTiket, PERAN_TIKET } from "@/lib/layanan/tiket";
import { ambilLibur, ambilPengaturan, tahunLiburKosong } from "@/lib/pengaturan";
import { wajibPeran } from "@/lib/sesi";
import { JENIS_DOKUMEN, KEPUTUSAN, KLASBAR, milikTu, STATUS, sudahSelesai, tampilPos } from "@/lib/status";
import { hariIni, isi, isiAtauNull, tglPanjang, waktuLokal } from "@/lib/waktu";

export const metadata: Metadata = { title: "Permohonan" };

export default async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const p = await wajibPeran(...KLASBAR, "ptsp");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const b = await db.permohonan.findUnique({
    where: { id }, include: { ...SERTA, importir: { include: { perusahaan: { select: { nama: true } } } }, barang_contoh: true, rujukan: true, kajian: { select: { id: true } }, asal: { select: { id: true, nomor_pksi: true } }, peninjauan: { where: { dibatalkan_pada: null }, select: { id: true, id_nadine: true } } },
  });
  if (!b) notFound();
  const libur = await ambilLibur();
  const saring = await dokumenTerlihat(p);
  const dokumen = saring ? await db.dokumen.findMany({ where: { permohonan_id: id, ...saring }, orderBy: { diunggah_pada: "asc" }, omit: { teks: true } }) : [];
  const daftarDokumen = dokumen.length > 0 && <DaftarDokumen dokumen={dokumen} id={p.id} bisaTarik={(d) => !b.dibatalkan_pada && (d.pemilik_id === p.id || (p.peran === "kasi" && b.seksi === p.seksi && d.dicatat_di_nadine))} internal={p.peran !== "ptsp"} bisaBuka={(d) => !d.dibuka_pada && !b.dibatalkan_pada && pegangBerkas(p, b) && KEPUTUSAN[d.jenis] === b.status} />;

  if (p.peran === "ptsp") {
    if (b.dibatalkan_pada) notFound();
    const luar = saringLuar(b, (await ambilPengaturan("kolom_tampil")).ptsp, libur);
    return (
      <div className="tumpuk">
        <div className="rapat"><h1>{luar.barang ?? `Permohonan ${luar.id_nadine}`}</h1><p className="redup">ID Nadine {luar.id_nadine}. Tahap sekarang: {luar.tahap}.</p></div>
        <div className="dua">
          <section className="lembar"><h2>Garis jejak</h2>{luar.jejak.length > 0 && <Alur3D tahap={luar.jejak.at(-1)!.tahap} pernah={luar.jejak.map((j) => j.tahap)} />}<GarisJejak titik={luar.jejak} /><RincianLuar d={luar} /></section>
          <div className="tumpuk">
            {daftarDokumen && <section className="lembar"><h2>Dokumen</h2>{daftarDokumen}</section>}
            <div><Link className="tombol" href={`/tiket/baru?nadine=${b.id_nadine}`}>Tanya analis tentang berkas ini</Link></div>
            <BuatKode id={id} />
          </div>
        </div>
        <p><Link href="/cari">Kembali ke pencarian</Link></p>
      </div>
    );
  }

  const h = hitungan(b, libur);
  const batal = Boolean(b.dibatalkan_pada);
  const pegang = pegangBerkas(p, b) && !batal;
  const tu = p.peran === "tu" && !batal;
  const langkah = batal ? [] : langkahUntuk(p, b);
  const selesai = sudahSelesai(b.status);
  const [riwayat, aturan, { maks_mb }, pelaksana, notif, tiket, mirip, seksiLain, liburKosong] = await Promise.all([
    db.riwayat_status.findMany({ where: { permohonan_id: id }, orderBy: { urutan: "asc" }, include: { pelaku: { select: { nama: true } } } }),
    b.versi_aturan_jam ? db.pengaturan.findUnique({ where: { id: b.versi_aturan_jam } }) : null,
    ambilPengaturan("berkas"),
    p.peran === "kasi" ? pelaksanaSeksi(p.seksi) : [],
    db.notifikasi.findMany({ where: { permohonan_id: id, kanal: "email" }, orderBy: { dibuat_pada: "desc" }, take: 5 }),
    PERAN_TIKET.includes(p.peran) ? db.tiket.findMany({ where: { permohonan_id: id }, orderBy: { nomor: "desc" }, select: { id: true, nomor: true, topik: true } }) : [],
    p.peran === "tu" ? [] : serupaPermohonan(b),
    p.peran === "kasi" ? seksiBerkasi(p.seksi) : [],
    tahunLiburKosong(),
  ]);
  const tahunBatas = Number((h.batasData ?? h.batas ?? "").slice(0, 4));
  const surat = (r: (typeof riwayat)[number]) => {
    const d = b.permintaan_data.find((x) => x.riwayat_id === r.id), u = b.uji_lab.find((x) => x.riwayat_id === r.id), s = b.uji_lab.find((x) => x.riwayat_selesai_id === r.id);
    if (d) return `Surat nomor ${d.nomor}, batas pemohon ${tglPanjang(isi(d.batas))}.`;
    if (u) return `ND nomor ${u.nomor_nd}${u.nomor_ceisa ? `, permohonan CEISA ${u.nomor_ceisa}` : ""}.`;
    if (s) return `SHPIB nomor ${s.nomor_shpib}.`;
    if (b.permintaan_data.some((x) => x.riwayat_selesai_id === r.id)) return "Data tambahan diterima lengkap.";
    if (r.status === "terbit") return `PKSI nomor ${b.nomor_pksi}, pos tarif ${tampilPos(b.pos_tetap)}.`;
    if (r.status === "ditolak") return `Surat nomor ${b.nomor_tolak}. ${b.alasan_tolak}`;
    return "";
  };
  const nomorSurat = (r: (typeof riwayat)[number]) =>
    b.permintaan_data.find((x) => x.riwayat_id === r.id)?.nomor ?? b.uji_lab.find((x) => x.riwayat_id === r.id)?.nomor_nd ?? b.uji_lab.find((x) => x.riwayat_selesai_id === r.id)?.nomor_shpib ?? (r.status === "terbit" ? b.nomor_pksi : r.status === "ditolak" ? b.nomor_tolak : null);
  const dibatalkan = riwayat.filter((r) => r.dibatalkan_pada);
  const jenisUnggah = Object.entries(JENIS_DOKUMEN).filter(([k]) => !tu || ["permohonan", "lampiran"].includes(k));
  const ya = (x: boolean) => (x ? "Ya" : "Tidak");
  const pokok: [string, React.ReactNode][] = [
    ["Perusahaan", b.importir.nama], ["Alamat", b.importir.alamat], ["Telepon", b.importir.telepon], ["Email", b.importir.email],
    ["NPWP", b.importir.npwp && dekripsi(b.importir.npwp)], ["Nomor identitas", b.importir.nomor_identitas], ["Akun importir", tu && (b.importir.perusahaan ? `Terlihat oleh akun ${b.importir.perusahaan.nama}` : "Belum terhubung ke akun")], ["Nomor surat", b.nomor_surat],
    ["Tanggal surat", b.tanggal_surat && tglPanjang(isi(b.tanggal_surat))], ["Diterima", tglPanjang(isi(b.tanggal_diterima))], ["Lengkap", tglPanjang(isi(b.tanggal_lengkap))],
    ["Merek dan tipe", b.merek], ["Data pendukung", b.data_pendukung], ["Pelabuhan pemasukan", b.pelabuhan], ["Penjelasan barang", b.uraian], ["Pendapat pos tarif", tampilPos(b.pos_pendapat)],
    ["Sedang diajukan PIB", ya(b.sedang_pib)], ["Sedang keberatan atau banding", ya(b.sedang_keberatan)],
    ["Pos tarif penetapan", tampilPos(b.pos_tetap)], ["Pelaksana", b.pelaksana?.nama ?? "Belum dibagikan"], ["Seksi", b.seksi],
    ["Hardcopy diterima", b.tanggal_hardcopy ? tglPanjang(isi(b.tanggal_hardcopy)) : tu && "Belum dicatat"],
    ["Meninjau PKSI", b.asal ? <Link href={`/permohonan/${b.asal.id}`}>{b.asal.nomor_pksi}</Link> : b.nomor_pksi_asal && `${b.nomor_pksi_asal} (belum tercatat di HARMONI)`],
    ["Peninjauan", b.peninjauan.length > 0 && b.peninjauan.map((x) => <Link key={x.id} href={`/permohonan/${x.id}`}>{x.id_nadine}</Link>)],
  ];

  return (
    <div className="tumpuk">
      <div className="rapat">
        <h1>{b.nama_barang}</h1>
        <p className="redup">ID Nadine {b.id_nadine}, {b.importir.nama}{b.jenis === "peninjauan" ? ", peninjauan" : ""}</p>
        {batal && <p className="peringatan keras">Pendaftaran dibatalkan pada {waktuLokal(b.dibatalkan_pada!)}. Alasan: {b.alasan_batal}</p>}
      </div>
      {!batal && (
        <section className="lembar posisi-kini" aria-label="Posisi sekarang">
          <Alur3D tahap={STATUS[b.status].tahap} pernah={riwayat.filter((r) => !r.dibatalkan_pada).map((r) => STATUS[r.status].tahap)} />
          <div className="tumpuk">
            <div className="baris rapat-baris">{!selesai && <Cincin h={h} />}<div className="rapat"><LangkahMini status={b.status} /><Tanda h={h} selesai={selesai} /></div></div>
            {(langkah.length > 0 || (pegang && p.peran === "kasi" && !selesai)) && (
              <div className="rapat">
                {langkah.length > 0 && <h2>Langkah berikutnya</h2>}
                <div className="baris tindakan">
                  <PindahStatus id={id} status={b.status} langkah={langkah} hariIni={hariIni()} utama />
                  {tu && milikTu(b.status) && <TempelDisposisi id={id} pelaksana={await pelaksanaAktif()} />}
                  {pegang && p.peran === "kasi" && !selesai && <Bagikan id={id} pelaksana={pelaksana} kini={b.pelaksana_id} />}
                  {pegang && b.seksi && seksiLain.length > 0 && !selesai && <PindahSeksi id={id} seksi={seksiLain} />}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
      <nav className="baris tautan ke-bagian" aria-label="Bagian halaman"><a href="#data-pokok">Data pokok</a>{p.peran !== "tu" && !batal && <a href="#kajian-serupa">Kajian serupa{mirip.length ? ` (${mirip.length})` : ""}</a>}</nav>
      <section className="lembar">
        <h2>Hari kerja</h2>
        <div className="tiga">
          <div><span>Menurut acuan yang berlaku</span><b>{h.hari} hari</b><span className="redup kecil">Dari jatah {h.jatah} hari kerja. {kalimatBatas(h)}. {h.berhenti ? "" : `Dihitung setelah ${tglPanjang(h.mulai)}.`}</span></div>
          <div><span>Sejak permohonan lengkap</span><b>{h.total} hari</b><span className="redup kecil">Dihitung setelah {tglPanjang(isi(b.tanggal_lengkap))}.{h.lab > 0 && ` Tanpa waktu di lab: ${h.total - h.lab} hari.`}</span></div>
          <div><span>Di laboratorium</span><b>{h.lab} hari</b><span className="redup kecil">{b.uji_lab.length ? `Dari tanggal ND sampai tanggal SHPIB.${h.acuan === "setelah_hasil_lab" ? " Tidak mengurangi jatah." : ""}` : "Tidak diuji lab."}</span></div>
        </div>
        <p className="redup kecil" style={{ marginTop: 14 }}>Sabtu, Minggu, hari libur nasional, dan cuti bersama tidak dihitung. Acuan: {h.acuan === "setelah_hasil_lab" ? "setelah hasil lab" : "sesuai bunyi PMK 194/PMK.04/2016 Pasal 5 ayat (1)"}. Dasar: {aturan?.dasar_tertulis ?? "tidak tercatat."} Hanya untuk internal.</p>
        {!selesai && !batal && liburKosong.includes(tahunBatas) && <p className="peringatan" style={{ marginTop: 14 }}>Hari libur tahun {tahunBatas} belum dinyatakan lengkap oleh admin, jadi batas ini masih bisa bergeser.</p>}
      </section>
      <div className="dua">
        <div className="tumpuk">
          <section className="lembar">
            <h2>Garis jejak</h2>
            <GarisJejak titik={riwayat.filter((r) => !r.dibatalkan_pada).map((r) => ({
              tanggal: isi(r.tanggal_kejadian), judul: STATUS[r.status].nama, keterangan: surat(r), catatan: r.catatan ?? undefined, pelaku: `${r.pelaku?.nama ?? "Sistem"}, dicatat ${waktuLokal(r.dicatat_pada)}`,
              aksi: pegang && nomorSurat(r) ? <PerbaikiNomor id={id} riwayat_id={r.id} nomor={nomorSurat(r)!} pksi={r.status === "terbit" ? { tanggal: isi(b.tanggal_pksi!), pos: tampilPos(b.pos_tetap) ?? "", hariIni: hariIni() } : undefined} /> : undefined,
            }))} />
            {!batal && bolehUrungkan(p, b) && <div style={{ marginTop: 12 }}><UrungkanStatus id={id} status={b.status} nama={STATUS[b.status].nama} /></div>}
            {dibatalkan.length > 0 && (
              <details className="tanya" style={{ marginTop: 12 }}>
                <summary>Status yang pernah diurungkan ({dibatalkan.length})</summary>
                <ul className="kecil">{dibatalkan.map((r) => <li key={r.id}>{STATUS[r.status].nama}, {tglPanjang(isi(r.tanggal_kejadian))}. Diurungkan {r.dibatalkan_oleh} pada {waktuLokal(r.dibatalkan_pada!)}.</li>)}</ul>
              </details>
            )}
          </section>
          <section className="lembar tumpuk">
            <h2 style={{ margin: 0 }}>Dokumen</h2>
            {daftarDokumen || <p className="redup">Belum ada dokumen.</p>}
            {(tu || pegang) && <div><UnggahDokumen id={id} jenis={jenisUnggah} maks={maks_mb} /></div>}
          </section>
          <section className="lembar">
            <h2>Barang contoh</h2>
            <dl className="data">
              <dt>Disertakan</dt><dd>{b.ada_contoh ? "Ada" : "Tidak ada"}</dd>
              {b.ada_contoh && <><dt>Diminta kembali</dt><dd>{ya(b.contoh_diminta)}</dd></>}
              {b.barang_contoh && <><dt>Diterima</dt><dd>{tglPanjang(isi(b.barang_contoh.tanggal_terima))}, {b.barang_contoh.jumlah}</dd></>}
              {h.batasAmbil && <><dt>Batas ambil</dt><dd>{tglPanjang(h.batasAmbil)}</dd></>}
              {b.barang_contoh?.tanggal_diambil && <><dt>Diambil</dt><dd>{tglPanjang(isi(b.barang_contoh.tanggal_diambil))}</dd></>}
            </dl>
            {tu && <div style={{ marginTop: 12 }}><CatatContoh id={id} hariIni={hariIni()} awal={{ contoh_diminta: b.contoh_diminta, tanggal_terima: isiAtauNull(b.barang_contoh?.tanggal_terima) ?? undefined, jumlah: b.barang_contoh?.jumlah, tanggal_diambil: isiAtauNull(b.barang_contoh?.tanggal_diambil) }} /></div>}
          </section>
          {(b.rujukan.length > 0 || tu || pegang) && (
            <section className="lembar">
              <h2>ID Nadine naskah lain</h2>
              {b.rujukan.length > 0 && <dl className="data">{b.rujukan.map((r) => <div key={r.id} style={{ display: "contents" }}><dt>{r.keterangan}</dt><dd>{r.id_nadine}</dd></div>)}</dl>}
              {(tu || pegang) && <TambahRujukan id={id} />}
            </section>
          )}
        </div>
        <div className="tumpuk">
          <section className="lembar" id="data-pokok">
            <h2>Data pokok</h2>
            <dl className="data">{pokok.filter(([, v]) => v).map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            {tu && <div className="baris" style={{ marginTop: 12 }}><Link className="tombol polos" href={`/permohonan/${id}/perbaiki`}>Perbaiki data</Link><CatatHardcopy id={id} hariIni={hariIni()} awal={isiAtauNull(b.tanggal_hardcopy)} /><BatalkanPendaftaran id={id} /></div>}
          </section>
          {p.peran !== "tu" && !batal && (
            <section className="rapat" id="kajian-serupa">
              <h2>Kajian serupa di pustaka</h2>
              {mirip.length > 0 ? <DaftarKajian isi={mirip} banding={b.kajian?.id} /> : <p className="lembar redup">Belum ada kajian yang serupa.</p>}
              <div>{b.kajian ? <Link href={`/pustaka/${b.kajian.id}`}>Buka lembar kajian permohonan ini</Link> : bolehMenulis(p) && <BuatLembar permohonan_id={id} />}</div>
            </section>
          )}
          {notif.length > 0 && (
            <section className="lembar">
              <h2>Email ke pemohon</h2>
              <ul className="rapat kecil" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                {notif.map((n) => <li key={n.id}>{n.judul}<div className="redup">{{ antre: n.galat ? `Belum terkirim, dicoba lagi (${n.percobaan} kali)` : "Menunggu dikirim", terkirim: `Terkirim ${n.dikirim_pada ? waktuLokal(n.dikirim_pada) : ""}`, gagal: "Gagal dikirim setelah beberapa kali dicoba", batal: "Tidak jadi dikirim" }[n.status]}</div></li>)}
              </ul>
            </section>
          )}
          {tiket.length > 0 && (
            <section className="lembar">
              <h2>Pertanyaan PTSP</h2>
              <ul className="rapat" style={{ listStyle: "none", margin: 0, padding: 0 }}>{tiket.map((t) => <li key={t.id}><Link href={`/tiket/${t.id}`}>{namaTiket(t)}, {t.topik}</Link></li>)}</ul>
            </section>
          )}
          {tu && <BuatKode id={id} />}
        </div>
      </div>
      <p>{["pelaksana", "kasi"].includes(p.peran) ? <Link href="/berkas">Kembali ke {p.peran === "kasi" ? "berkas seksi" : "berkas saya"}</Link> : <Link href="/cari">Kembali ke pencarian</Link>}</p>
    </div>
  );
}
