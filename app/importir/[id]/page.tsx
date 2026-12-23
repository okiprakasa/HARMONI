import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PutuskanAkun } from "@/komponen/akun-importir";
import { db } from "@/lib/db";
import { ALASAN_TOLAK, padananNama, padananNomor } from "@/lib/layanan/importir";
import { nomorBersih } from "@/lib/layanan/perusahaan";
import { wajibPeran } from "@/lib/sesi";
import { waktuLokal } from "@/lib/waktu";
export const metadata: Metadata = { title: "Pengajuan akun importir" };
export default async function Pengajuan({ params }: { params: Promise<{ id: string }> }) {
  await wajibPeran("tu");
  const { id } = await params;
  const a = /^[0-9a-f-]{36}$/.test(id) ? await db.pengajuan_akun.findUnique({ where: { id } }) : null;
  if (!a) notFound();
  const menunggu = a.status === "menunggu";
  const [ada, nomor, nama] = await Promise.all([db.perusahaan.findUnique({ where: { nomor_identitas: nomorBersih(a.nomor_identitas) }, include: { _count: { select: { pengguna: true } } } }), menunggu ? padananNomor(db, a.nomor_identitas) : [], menunggu ? padananNama(db, a.perusahaan) : []]);
  const nadine = (x: { permohonan: { id_nadine: string }[] }) => x.permohonan.map((b) => b.id_nadine).join(", ");
  return (
    <div className="tumpuk sempit">
      <h1>{a.perusahaan}</h1>
      <section className="lembar"><h2>Pengajuan akun</h2><dl className="data"><dt>Nomor identitas</dt><dd>{a.nomor_identitas}</dd><dt>Nama</dt><dd>{a.nama}</dd><dt>Email</dt><dd>{a.email}, sudah dibuktikan dengan kode</dd><dt>Diajukan</dt><dd>{waktuLokal(a.dibuat_pada)}</dd></dl></section>
      {menunggu ? (
        <>
          {ada && <p className={ada.nama === a.perusahaan ? "peringatan" : "peringatan keras"}>Nomor ini sudah terdaftar atas nama <strong>{ada.nama}</strong> dengan {ada._count.pengguna} akun. Akun baru akan melihat permohonan yang sama.</p>}
          <section className="lembar"><h2>Permohonan dengan nomor yang sama</h2>{nomor.length ? <ul className="polosan">{nomor.map((x) => <li key={x.id}>{x.nama}<div className="redup kecil">ID Nadine {nadine(x) || "tidak ada yang berlaku"}{x.email && `, email ${x.email}`}</div></li>)}</ul> : <p className="redup">Belum ada permohonan baru yang memakai nomor ini.</p>}{nomor.length > 0 && <p className="redup kecil" style={{ marginTop: 12 }}>Permohonan ini langsung terlihat setelah akun aktif. Bandingkan emailnya dengan email pengaju.</p>}</section>
          <PutuskanAkun id={id} nomor={a.nomor_identitas} calon={nama.map((x) => ({ id: x.id, nama: x.nama, email: x.email, nadine: nadine(x) }))} alasan={Object.entries(ALASAN_TOLAK)} />
        </>
      ) : <p>Pengajuan ini sudah {a.status === "disetujui" ? "disetujui" : `ditolak. Alasan: ${a.alasan}`}</p>}
      <p><Link href="/importir">Kembali ke halaman Importir</Link></p>
    </div>
  );
}
