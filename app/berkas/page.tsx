import type { Metadata } from "next";
import Link from "next/link";
import { Bagikan, UnggahDokumen } from "@/komponen/aksi-berkas";
import { KartuMulai } from "@/komponen/bantuan";
import { Cincin, LangkahMini } from "@/komponen/langkah-mini";
import { Centang, PilihBanyak } from "@/komponen/pilih-banyak";
import { PindahStatus } from "@/komponen/status";
import { TabBerkas } from "@/komponen/tab-cari";
import { kalimatBatas, Tanda } from "@/komponen/tanda";
import { db } from "@/lib/db";
import { hitungan, kemendesakan, langkahUntuk, SERTA } from "@/lib/layanan/permohonan";
import { jumlahUsulanFaq } from "@/lib/layanan/kerja-tu";
import { ringkasanMenunggu } from "@/lib/layanan/ringkasan";
import { pelaksanaSeksi } from "@/lib/layanan/seksi";
import { tindakTerbuka } from "@/lib/layanan/topik";
import { ambilLibur, ambilPengaturan } from "@/lib/pengaturan";
import { tandaTenggat } from "@/lib/pustaka/topik";
import { wajibPeran } from "@/lib/sesi";
import { KEPUTUSAN } from "@/lib/status";
import { hariIni, isi } from "@/lib/waktu";

export const metadata: Metadata = { title: "Berkas" };
export default async function Berkas() {
  const p = await wajibPeran("pelaksana", "kasi");
  const kasi = p.peran === "kasi";
  const [libur, berkas, pelaksana, tanpaPksi, { maks_mb }, tiket, faq, ringkasan, tindak] = await Promise.all([
    ambilLibur(),
    db.permohonan.findMany({
      where: { dibatalkan_pada: null, status: { notIn: ["terbit", "ditolak"] }, ...(kasi ? { OR: [{ seksi: p.seksi }, { seksi: null }] } : { pelaksana_id: p.id }) }, include: SERTA,
    }),
    kasi ? pelaksanaSeksi(p.seksi) : [],
    kasi ? [] : db.permohonan.findMany({ where: { pelaksana_id: p.id, dibatalkan_pada: null, OR: Object.entries(KEPUTUSAN).map(([jenis, status]) => ({ status, dokumen: { none: { jenis, dibatalkan_pada: null, dibuka_pada: { not: null } } } })) }, orderBy: { tanggal_diterima: "desc" }, take: 10, select: { id: true, id_nadine: true, nama_barang: true, status: true, nomor_pksi: true, nomor_tolak: true } }),
    ambilPengaturan("berkas"),
    db.tiket.count({ where: { status: "menunggu", ...(kasi ? { naik_pada: { not: null } } : {}) } }),
    kasi ? jumlahUsulanFaq() : 0,
    kasi ? db.ringkasan.count({ where: ringkasanMenunggu }) : 0,
    tindakTerbuka(p),
  ]);
  const daftar = berkas.map((b) => ({ b, h: hitungan(b, libur), l: langkahUntuk(p, b) })).sort((x, y) => kemendesakan(x.b, x.h) - kemendesakan(y.b, y.h));
  const kelompok = kasi ? [["Belum dibagikan", daftar.filter(({ b }) => !b.pelaksana_id)] as const, ["Sedang dikerjakan", daftar.filter(({ b }) => b.pelaksana_id)] as const] : [["", daftar] as const];
  const butir = daftar.map(({ b, l }) => ({ id: b.id, nama: b.nama_barang, perusahaan: b.importir.nama, id_nadine: b.id_nadine, diterima: isi(b.tanggal_diterima), status: b.status, langkah: l, bisaDibagi: kasi }));
  const dekat = tindak.filter((t) => tandaTenggat(isi(t.tenggat!), hariIni()).gaya !== "biasa").length;
  return (
    <div className="tumpuk">
      <TabBerkas kini="/berkas" />
      <KartuMulai />
      <div className="rapat">
        <h1>{kasi ? "Berkas seksi" : "Berkas saya"}</h1>
        <p className="redup">{daftar.length ? `${daftar.length} berkas belum selesai. Yang paling mendesak ada di atas.` : "Tidak ada berkas yang perlu ditindaklanjuti."}{daftar.length > 0 && <span className="hanya-komputer"> Salinan Nadine bisa langsung ditempel dengan Ctrl+V, dan berkas surat bisa dijatuhkan di halaman ini.</span>}</p>
        {tiket + faq + ringkasan + dekat > 0 && <ul className="baris tautan">
          {tiket > 0 && <li><Link href="/tiket">{tiket} pertanyaan PTSP {kasi ? "lewat target" : "menunggu jawaban"}</Link></li>}
          {faq > 0 && <li><Link href="/faq/kelola">{faq} usulan FAQ menunggu persetujuan</Link></li>}
          {ringkasan > 0 && <li><Link href="/pustaka/ringkasan">{ringkasan} ringkasan menunggu persetujuan</Link></li>}
          {dekat > 0 && <li><Link href="/topik">{dekat} tindak lanjut topik dekat atau lewat tenggat</Link></li>}
        </ul>}
      </div>
      <PilihBanyak butir={butir} pelaksana={pelaksana} hariIni={hariIni()}>
      {kelompok.filter(([, d]) => d.length > 0).map(([judul, d]) => (
        <section key={judul} className="rapat">
          {judul && <h2>{judul} ({d.length})</h2>}
          <ul className="daftar">
            {d.map(({ b, h, l }) => (
              <li key={b.id} className="berkas">
                <Centang id={b.id} nama={b.nama_barang} />
                <Cincin h={h} />
                <div className="isi-berkas">
                  <Link className="judul-berkas" href={`/permohonan/${b.id}`} prefetch={false}>{b.nama_barang}</Link>
                  <div className="redup kecil">{b.id_nadine}, {b.importir.nama}{kasi && b.pelaksana ? `, ${b.pelaksana.nama}` : ""}</div>
                  <LangkahMini status={b.status} />
                  <div className="batas-berkas"><Tanda h={h} /> <span className="redup kecil">{kalimatBatas(h)}</span></div>
                </div>
                {kasi && !b.pelaksana_id ? <Bagikan id={b.id} pelaksana={pelaksana} kini={null} untuk={b.nama_barang} /> : <PindahStatus id={b.id} status={b.status} langkah={l} hariIni={hariIni()} ringkas untuk={b.nama_barang} />}
              </li>
            ))}
          </ul>
        </section>
      ))}
      </PilihBanyak>
      {tanpaPksi.length > 0 && (
        <section className="rapat">
          <h2>Sudah diputus, berkasnya belum terbuka untuk pemohon</h2>
          <p className="redup">Unggah PKSI atau surat penolakan yang sudah ditandatangani. Bila berkasnya sudah diunggah sebelum keputusannya dicatat, buka permohonannya lalu pilih "Buka untuk pemohon".</p>
          <ul className="daftar">
            {tanpaPksi.map((b) => (
              <li key={b.id} className="berkas">
                <div><Link className="judul-berkas" href={`/permohonan/${b.id}`} prefetch={false}>{b.nama_barang}</Link><div className="redup kecil">{b.id_nadine}</div></div>
                <div className="kecil">{b.nomor_pksi ?? b.nomor_tolak}</div>
                <UnggahDokumen id={b.id} jenis={b.status === "terbit" ? [["pksi", "PKSI"]] : [["surat_penolakan", "Surat penolakan"]]} maks={maks_mb} nama={b.status === "terbit" ? "Unggah PKSI" : "Unggah surat penolakan"} untuk={b.nama_barang} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
