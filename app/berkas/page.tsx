import type { Metadata } from "next";
import Link from "next/link";
import { Bagikan } from "@/komponen/aksi-berkas";
import { PindahStatus } from "@/komponen/status";
import { kalimatBatas, Tanda } from "@/komponen/tanda";
import { db } from "@/lib/db";
import { hitungan, kemendesakan, langkahUntuk, SERTA } from "@/lib/layanan/permohonan";
import { pelaksanaSeksi } from "@/lib/layanan/seksi";
import { ambilLibur } from "@/lib/pengaturan";
import { wajibPeran } from "@/lib/sesi";
import { STATUS } from "@/lib/status";
import { hariIni } from "@/lib/waktu";

export const metadata: Metadata = { title: "Berkas" };
export default async function Berkas() {
  const p = await wajibPeran("pelaksana", "kasi");
  const kasi = p.peran === "kasi";
  const [libur, berkas, pelaksana] = await Promise.all([
    ambilLibur(),
    db.permohonan.findMany({
      where: { dibatalkan_pada: null, status: { notIn: ["terbit", "ditolak"] }, ...(kasi ? { OR: [{ seksi: p.seksi }, { seksi: null }] } : { pelaksana_id: p.id }) }, include: SERTA,
    }),
    kasi ? pelaksanaSeksi(p.seksi) : [],
  ]);
  const daftar = berkas.map((b) => ({ b, h: hitungan(b, libur), l: langkahUntuk(p, b) })).sort((x, y) => (kasi ? Number(Boolean(x.b.pelaksana_id)) - Number(Boolean(y.b.pelaksana_id)) : 0) || kemendesakan(x.b, x.h) - kemendesakan(y.b, y.h));
  return (
    <div className="tumpuk">
      <div className="rapat">
        <h1>{kasi ? "Berkas seksi" : "Berkas saya"}</h1>
        <p className="redup">{daftar.length ? `${daftar.length} berkas belum selesai. ${kasi ? "Yang belum dibagikan" : "Yang paling mendesak"} ada di atas.` : "Tidak ada berkas yang perlu ditindaklanjuti."}</p>
      </div>
      {daftar.length > 0 && (
        <ul className="daftar">
          {daftar.map(({ b, h, l }) => (
            <li key={b.id} className="berkas">
              <div>
                <Link className="judul-berkas" href={`/permohonan/${b.id}`} prefetch={false}>{b.nama_barang}</Link>
                <div className="redup kecil">{b.id_nadine}, {b.importir.nama}{kasi && b.pelaksana ? `, ${b.pelaksana.nama}` : ""}</div>
                <div className="kecil">{STATUS[b.status].nama}</div>
              </div>
              <div><Tanda h={h} /><div className="redup kecil">{kalimatBatas(h)}</div></div>
              {kasi && !b.pelaksana_id ? <Bagikan id={b.id} pelaksana={pelaksana} kini={null} /> : <PindahStatus id={b.id} status={b.status} langkah={l} hariIni={hariIni()} ringkas />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
