import type { Metadata } from "next";
import Link from "next/link";
import { Bagikan, UnggahDokumen } from "@/komponen/aksi-berkas";
import { PindahStatus } from "@/komponen/status";
import { kalimatBatas, Tanda } from "@/komponen/tanda";
import { db } from "@/lib/db";
import { hitungan, kemendesakan, langkahUntuk, SERTA } from "@/lib/layanan/permohonan";
import { pelaksanaSeksi } from "@/lib/layanan/seksi";
import { ambilLibur, ambilPengaturan } from "@/lib/pengaturan";
import { wajibPeran } from "@/lib/sesi";
import { STATUS } from "@/lib/status";
import { hariIni } from "@/lib/waktu";

export const metadata: Metadata = { title: "Berkas" };
export default async function Berkas() {
  const p = await wajibPeran("pelaksana", "kasi");
  const kasi = p.peran === "kasi";
  const [libur, berkas, pelaksana, tanpaPksi, { maks_mb }] = await Promise.all([
    ambilLibur(),
    db.permohonan.findMany({
      where: { dibatalkan_pada: null, status: { notIn: ["terbit", "ditolak"] }, ...(kasi ? { OR: [{ seksi: p.seksi }, { seksi: null }] } : { pelaksana_id: p.id }) }, include: SERTA,
    }),
    kasi ? pelaksanaSeksi(p.seksi) : [],
    kasi ? [] : db.permohonan.findMany({ where: { pelaksana_id: p.id, dibatalkan_pada: null, status: "terbit", dokumen: { none: { jenis: "pksi", dibatalkan_pada: null } } }, orderBy: { tanggal_pksi: "desc" }, take: 10, select: { id: true, id_nadine: true, nama_barang: true, nomor_pksi: true } }),
    ambilPengaturan("berkas"),
  ]);
  const daftar = berkas.map((b) => ({ b, h: hitungan(b, libur), l: langkahUntuk(p, b) })).sort((x, y) => kemendesakan(x.b, x.h) - kemendesakan(y.b, y.h));
  const kelompok = kasi ? [["Belum dibagikan", daftar.filter(({ b }) => !b.pelaksana_id)] as const, ["Sedang dikerjakan", daftar.filter(({ b }) => b.pelaksana_id)] as const] : [["", daftar] as const];
  return (
    <div className="tumpuk">
      <div className="rapat">
        <h1>{kasi ? "Berkas seksi" : "Berkas saya"}</h1>
        <p className="redup">{daftar.length ? `${daftar.length} berkas belum selesai. Yang paling mendesak ada di atas.` : "Tidak ada berkas yang perlu ditindaklanjuti."}</p>
      </div>
      {kelompok.filter(([, d]) => d.length > 0).map(([judul, d]) => (
        <section key={judul} className="rapat">
          {judul && <h2>{judul} ({d.length})</h2>}
          <ul className="daftar">
            {d.map(({ b, h, l }) => (
              <li key={b.id} className="berkas">
                <div>
                  <Link className="judul-berkas" href={`/permohonan/${b.id}`} prefetch={false}>{b.nama_barang}</Link>
                  <div className="redup kecil">{b.id_nadine}, {b.importir.nama}{kasi && b.pelaksana ? `, ${b.pelaksana.nama}` : ""}</div>
                  <div className="kecil">{STATUS[b.status].nama}</div>
                </div>
                <div><Tanda h={h} /><div className="redup kecil">{kalimatBatas(h)}</div></div>
                {kasi && !b.pelaksana_id ? <Bagikan id={b.id} pelaksana={pelaksana} kini={null} untuk={b.nama_barang} /> : <PindahStatus id={b.id} status={b.status} langkah={l} hariIni={hariIni()} ringkas untuk={b.nama_barang} />}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {tanpaPksi.length > 0 && (
        <section className="rapat">
          <h2>PKSI terbit, berkasnya belum diunggah</h2>
          <p className="redup">Importir baru bisa mengunduh PKSI setelah berkasnya ada di sini.</p>
          <ul className="daftar">
            {tanpaPksi.map((b) => (
              <li key={b.id} className="berkas">
                <div><Link className="judul-berkas" href={`/permohonan/${b.id}`} prefetch={false}>{b.nama_barang}</Link><div className="redup kecil">{b.id_nadine}</div></div>
                <div className="kecil">{b.nomor_pksi}</div>
                <UnggahDokumen id={b.id} jenis={[["pksi", "PKSI"]]} maks={maks_mb} nama="Unggah PKSI" untuk={b.nama_barang} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
