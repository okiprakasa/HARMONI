import type { Metadata } from "next";
import Link from "next/link";
import { TombolKirim } from "@/komponen/form-dialog";
import { Surel } from "@/komponen/surel";
import { db } from "@/lib/db";
import { wajibPeran } from "@/lib/sesi";
import { waktuLokal } from "@/lib/waktu";
export const metadata: Metadata = { title: "Importir" };
export default async function Importir() {
  await wajibPeran("tu");
  const [dokumen, ajuan, akun] = await Promise.all([
    db.dokumen.findMany({ where: { dicatat_di_nadine: false, dibatalkan_pada: null, status_pindai: { not: "terinfeksi" }, permohonan: { dibatalkan_pada: null } }, orderBy: { diunggah_pada: "asc" }, omit: { teks: true }, include: { permohonan: { select: { id: true, id_nadine: true } } } }),
    db.pengajuan_akun.findMany({ where: { status: "menunggu" }, orderBy: { dibuat_pada: "asc" } }),
    db.pengguna.findMany({ where: { peran: "importir" }, orderBy: [{ aktif: "desc" }, { nama: "asc" }], include: { perusahaan: true, authenticator: { select: { aktif_pada: true } } } }),
  ]);
  return (
    <div className="tumpuk">
      <h1>Importir</h1>
      <section className="lembar">
        <h2>Belum dicatat di Nadine</h2>
        {!dokumen.length && <p className="redup">Semua unggahan importir sudah dicatat.</p>}
        {dokumen.length > 0 && (
          <table className="lipat">
            <thead><tr><th>Berkas</th><th>ID Nadine</th><th>Diunggah</th><th><span className="sr">Tindakan</span></th></tr></thead>
            <tbody>{dokumen.map((d) => <tr key={d.id}><td data-nama="Berkas">{d.status_pindai === "bersih" ? <a href={`/api/dokumen/${d.id}`}>{d.nama_berkas}</a> : <span>{d.nama_berkas}<br /><span className="redup kecil">Sedang dipindai antivirus</span></span>}</td><td data-nama="ID Nadine"><Link href={`/permohonan/${d.permohonan?.id}`}>{d.permohonan?.id_nadine}</Link></td><td data-nama="Diunggah">{waktuLokal(d.diunggah_pada)}</td><td data-nama="Tindakan">{d.status_pindai === "bersih" && <TombolKirim gaya="tombol" alamat={`/api/dokumen/${d.id}/nadine`} nama="Sudah dicatat" untuk={d.nama_berkas} berhasil="Dokumen ditandai sudah dicatat di Nadine." />}</td></tr>)}</tbody>
          </table>
        )}
      </section>
      <section className="lembar">
        <h2>Pengajuan akun</h2>
        {ajuan.length ? <ul className="polosan">{ajuan.map((a) => <li key={a.id}><Link href={`/importir/${a.id}`}>{a.perusahaan}</Link><div className="redup kecil">{a.nama}, diajukan {waktuLokal(a.dibuat_pada)}</div></li>)}</ul> : <p className="redup">Tidak ada pengajuan yang menunggu.</p>}
      </section>
      <section className="lembar">
        <h2>Akun importir</h2>
        {!akun.length && <p className="redup">Belum ada akun importir.</p>}
        {akun.length > 0 && (
          <table className="lipat">
            <thead><tr><th>Nama</th><th>Perusahaan</th><th>Email</th><th>Akun</th><th><span className="sr">Tindakan</span></th></tr></thead>
            <tbody>{akun.map((a) => <tr key={a.id}><td data-nama="Nama">{a.nama}</td><td data-nama="Perusahaan">{a.perusahaan?.nama}</td><td data-nama="Email"><span><Surel a={a.email} /></span></td><td data-nama="Akun">{a.aktif ? "Aktif" : "Tidak aktif"}{a.authenticator?.aktif_pada && ", dengan authenticator"}</td><td data-nama="Tindakan"><div className="baris"><TombolKirim alamat={`/api/importir/akun/${a.id}`} cara="PUT" isi={{ aktif: !a.aktif }} nama={a.aktif ? "Nonaktifkan" : "Aktifkan"} untuk={a.nama} berhasil={a.aktif ? "Akun dinonaktifkan." : "Akun aktif lagi."} yakin={a.aktif ? "Nonaktifkan akun ini? Orangnya langsung keluar dan tidak bisa masuk lagi." : undefined} />{a.authenticator?.aktif_pada && <TombolKirim alamat={`/api/pengguna/${a.id}/authenticator`} cara="DELETE" nama="Lepas authenticator" untuk={a.nama} berhasil="Authenticator dilepas. Orangnya bisa masuk dengan kode email." yakin="Lakukan hanya bila Anda yakin yang meminta memang orangnya, misalnya dengan bertemu atau menelepon nomor yang sudah dikenal. Semua perangkatnya ikut keluar." />}</div></td></tr>)}</tbody>
          </table>
        )}
      </section>
    </div>
  );
}
