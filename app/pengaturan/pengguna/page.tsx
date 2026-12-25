import type { Metadata } from "next";
import { FormBanyakPengguna, FormPengguna } from "@/komponen/form-admin";
import { TombolKirim } from "@/komponen/form-dialog";
import { Surel } from "@/komponen/surel";
import { db } from "@/lib/db";
import { daftarSeksi } from "@/lib/layanan/seksi";
import { wajibPeran } from "@/lib/sesi";
import { NAMA_PERAN } from "@/lib/status";
export const metadata: Metadata = { title: "Pengguna" };
export default async function Pengguna() {
  const p = await wajibPeran("admin");
  const [orang, seksi] = await Promise.all([db.pengguna.findMany({ where: { peran: { not: "importir" } }, include: { authenticator: { select: { aktif_pada: true } } }, orderBy: [{ aktif: "desc" }, { nama: "asc" }] }), daftarSeksi()]);
  const peran = Object.entries(NAMA_PERAN).filter(([k]) => k !== "importir");
  return (
    <div className="tumpuk">
      <div className="baris antara"><h1>Pengguna</h1><div className="baris"><FormBanyakPengguna peran={peran} seksi={seksi} /><FormPengguna peran={peran} seksi={seksi} /></div></div>
      <section className="lembar">
        <table className="lipat">
          <thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Seksi</th><th>Akun</th><th><span className="sr">Tindakan</span></th></tr></thead>
          <tbody>{orang.map((o) => <tr key={o.id}><td data-nama="Nama">{o.nama}</td><td data-nama="Email"><span><Surel a={o.email} /></span></td><td data-nama="Peran">{NAMA_PERAN[o.peran]}</td><td data-nama="Seksi">{o.seksi ?? ""}</td><td data-nama="Akun">{o.aktif ? "Aktif" : "Tidak aktif"}{o.authenticator?.aktif_pada && ", dengan authenticator"}</td><td data-nama="Tindakan"><div className="baris"><FormPengguna awal={{ id: o.id, nama: o.nama, email: o.email, peran: o.peran, seksi: o.seksi, aktif: o.aktif }} peran={peran} seksi={seksi} />{o.id !== p.id && o.authenticator?.aktif_pada && <TombolKirim alamat={`/api/pengguna/${o.id}/authenticator`} cara="DELETE" nama="Lepas authenticator" untuk={o.nama} berhasil="Authenticator dilepas. Orangnya bisa masuk dengan kode email." yakin="Lakukan hanya bila Anda yakin yang meminta memang orangnya, misalnya dengan bertemu atau menelepon nomor yang sudah dikenal. Semua perangkatnya ikut keluar." />}</div></td></tr>)}</tbody>
        </table>
      </section>
    </div>
  );
}
