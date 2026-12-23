import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TombolKirim } from "@/komponen/form-dialog";
import { TandaTiket } from "@/komponen/tanda";
import { AlihkanTiket, BalasTiket, JadikanFaq } from "@/komponen/tiket";
import { db } from "@/lib/db";
import { topikFaq } from "@/lib/layanan/faq";
import { pelaksanaAktif } from "@/lib/layanan/seksi";
import { bolehMenjawab, KETERANGAN_JAWABAN, lewatTarget, namaTiket, PERAN_TIKET, SERTA_TIKET } from "@/lib/layanan/tiket";
import { ambilPengaturan } from "@/lib/pengaturan";
import { wajibPeran } from "@/lib/sesi";
import { isi, waktuLokal } from "@/lib/waktu";

export const metadata: Metadata = { title: "Tiket" };
const KEADAAN_FAQ = { tayang: "Sudah tayang di FAQ.", menunggu: "Diajukan menjadi FAQ, menunggu persetujuan Kasi.", draf: "Usulan FAQ dikembalikan Kasi." };

export default async function Tiket({ params }: { params: Promise<{ id: string }> }) {
  const p = await wajibPeran(...PERAN_TIKET);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const t = await db.tiket.findUnique({ where: { id }, include: { ...SERTA_TIKET, pesan: { orderBy: { dibuat_pada: "asc" }, include: { penulis: { select: { nama: true } }, faq: { select: { status: true } } } } } });
  if (!t) notFound();
  const ptsp = p.peran === "ptsp", kasi = p.peran === "kasi", terbuka = t.status !== "selesai";
  const [kolom, topik, pelaksana] = await Promise.all([ambilPengaturan("kolom_tampil"), ptsp ? [] : topikFaq(), kasi && terbuka ? pelaksanaAktif() : []]);
  // Nama analis hanya keluar dari server bila pengaturan mengizinkannya.
  const nama = (analis: string) => (!ptsp || kolom.ptsp.analis ? analis : "Analis Klasbar");
  return (
    <div className="tumpuk" style={{ maxWidth: 800 }}>
      <div className="rapat">
        <h1>{t.topik}</h1>
        <p className="redup">Tiket {namaTiket(t)}, {t.petugas ? `dipegang ${nama(t.petugas.nama)}` : "dipegang Kasi"}{t.permohonan && <>, tentang <Link href={`/permohonan/${t.permohonan.id}`}>ID Nadine {t.permohonan.id_nadine}</Link></>}</p>
        <p><TandaTiket t={{ status: t.status, batas: isi(t.batas), lewat: lewatTarget(t), lanjutan: Boolean(t.dijawab_pada) }} />{t.naik_pada && !t.dijawab_pada && terbuka && <span className="redup kecil"> Sudah naik ke Kasi.</span>}</p>
      </div>
      <ol className="percakapan" aria-label="Percakapan">
        <li className="lembar"><div className="redup kecil"><strong>{t.pembuat.nama}</strong>, {waktuLokal(t.dibuat_pada)}</div><p className="tulisan">{t.pertanyaan}</p></li>
        {t.pesan.map((m) => (
          <li key={m.id} className={m.jawaban ? "lembar jawaban" : "lembar"}>
            <div className="redup kecil"><strong>{m.jawaban ? nama(m.penulis.nama) : m.penulis.nama}</strong>, {waktuLokal(m.dibuat_pada)}</div>
            <p className="tulisan">{m.isi}</p>
            {m.jawaban && <p className="redup kecil">{KETERANGAN_JAWABAN}</p>}
            {m.jawaban && !ptsp && (m.faq ? <p className="kecil">{KEADAAN_FAQ[m.faq.status]} <Link href="/faq/kelola">Kelola FAQ</Link></p> : <div><JadikanFaq id={id} pesan_id={m.id} topik={topik} awal={{ topik: t.topik, pertanyaan: t.pertanyaan.slice(0, 500), jawaban: m.isi }} /></div>)}
          </li>
        ))}
      </ol>
      {(ptsp ? terbuka : bolehMenjawab(p, t)) && <BalasTiket id={id} analis={!ptsp} />}
      {p.peran === "pelaksana" && terbuka && !bolehMenjawab(p, t) && <p className="redup">Tiket ini dipegang {t.petugas?.nama ?? "Kasi"}. Kasi bisa mengalihkannya kepada Anda.</p>}
      {terbuka && (kasi || ptsp) && <div className="baris">{kasi && <AlihkanTiket id={id} pelaksana={pelaksana.filter((x) => x.id !== t.petugas_id)} />}{ptsp && <TombolKirim gaya="tombol" alamat={`/api/tiket/${id}/selesai`} nama="Tandai selesai" berhasil="Tiket selesai." yakin="Tandai tiket ini selesai? Percakapannya tetap bisa dibaca, tetapi tidak bisa ditambah." />}</div>}
      {!terbuka && <p className="redup">Tiket sudah selesai.{ptsp && <> Untuk pertanyaan lain, <Link href="/tiket/baru">buat pertanyaan baru</Link>.</>}</p>}
      <p><Link href="/tiket">Kembali ke daftar tiket</Link></p>
    </div>
  );
}
