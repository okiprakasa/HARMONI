import type { Metadata } from "next";
import { KartuMulai } from "@/komponen/bantuan";
import Link from "next/link";
import { db } from "@/lib/db";
import { permintaanAktif, permohonanSaya } from "@/lib/layanan/importir";
import { saringLuar } from "@/lib/layanan/tampil";
import { ambilLibur, ambilPengaturan } from "@/lib/pengaturan";
import { wajibPeran } from "@/lib/sesi";
import { hariIni, isi, tglPendek } from "@/lib/waktu";
export const metadata: Metadata = { title: "Permohonan" };
export default async function Saya() {
  const p = await wajibPeran("importir");
  const [semua, kolom, libur, usaha] = await Promise.all([permohonanSaya(p), ambilPengaturan("kolom_tampil"), ambilLibur(), db.perusahaan.findUnique({ where: { id: p.perusahaan_id ?? "" } })]);
  const daftar = semua.map((b) => ({ id: b.id, minta: permintaanAktif(b), l: saringLuar(b, kolom.importir, libur) })).sort((a, b) => Number(Boolean(b.minta)) - Number(Boolean(a.minta)));
  const h = hariIni();
  return (
    <div className="tumpuk" style={{ maxWidth: 900 }}>
      <KartuMulai />
      <div className="rapat"><h1>Permohonan {usaha?.nama}</h1><p className="redup">{daftar.length ? `${daftar.length} permohonan. Yang menunggu data dari Anda ada di atas.` : "Belum ada permohonan yang tercatat untuk perusahaan ini. Bila seharusnya ada, tanyakan kepada petugas PTSP."}</p></div>
      {daftar.length > 0 && (
        <ul className="daftar">
          {daftar.map(({ id, minta, l }) => (
            <li key={id}>
              <Link className="butir" href={`/saya/${id}`} prefetch={false}>
                <div className="redup kecil">{l.id_nadine}</div>
                <div><strong>{l.barang ?? `Permohonan ${l.id_nadine}`}</strong><div className="redup kecil">{l.tahap}, sejak {tglPendek(l.jejak.at(-1)!.tanggal)}</div></div>
                <div>{minta && <span className={isi(minta.batas) < h ? "tanda lewat" : "tanda mendekati"}>Kirim data, {isi(minta.batas) < h ? "lewat batas" : "batas"} {tglPendek(isi(minta.batas))}</span>}</div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
