import type { Metadata } from "next";
import { KartuMulai } from "@/komponen/bantuan";
import Link from "next/link";
import { db } from "@/lib/db";
import { emailGagalPada } from "@/lib/email";
import { antreanSehat } from "@/lib/pekerjaan";
import { barisBerlaku, tahunLiburKosong } from "@/lib/pengaturan";
import { wajibPeran } from "@/lib/sesi";
import { waktuLokal } from "@/lib/waktu";
export const metadata: Metadata = { title: "Pengaturan" };
export default async function Pengaturan() {
  await wajibPeran("admin");
  const [kosong, orang, jam, gagal] = await Promise.all([tahunLiburKosong(), db.pengguna.count({ where: { aktif: true } }), barisBerlaku("aturan_jam"), db.notifikasi.count({ where: { status: "gagal", dibuat_pada: { gte: new Date(Date.now() - 7 * 86_400_000) } } })]);
  const acuan = (jam.nilai as { acuan_jam: string }).acuan_jam;
  const butir = [
    ["/pengaturan/pengguna", "Pengguna", `${orang} akun aktif`],
    ["/pengaturan/libur", "Hari libur", kosong.length ? `Tahun ${kosong.join(" dan ")} belum dinyatakan lengkap` : "Tahun ini dan tahun depan sudah lengkap"],
    ["/pengaturan/jam", "Jam layanan", acuan === "setelah_hasil_lab" ? "Acuan: setelah hasil lab" : "Acuan: sesuai bunyi PMK 194/PMK.04/2016"],
    ["/pengaturan/kolom", "Kolom yang tampil", "Untuk PTSP, importir, dan publik"],
    ["/pengaturan/lainnya", "Masuk, notifikasi, berkas, dan pustaka", "Domain email, saluran, target jawaban, ukuran berkas, masa berlaku PKSI"],
    ["/pustaka/tinjau", "Tandai kajian perlu ditinjau", "Saat BTKI atau ketentuan klasifikasi berubah"],
    ["/pustaka/padanan", "Padanan istilah", "Kata lain untuk bahan, fungsi, dan bentuk yang sama"],
    ["/pengaturan/audit", "Log audit", "Siapa mengubah apa dan kapan"],
  ] as const;
  return (
    <div className="tumpuk sempit">
      <KartuMulai />
      <h1>Pengaturan</h1>
      {kosong.length > 0 && <p className="peringatan">Hari libur tahun {kosong.join(" dan ")} belum dinyatakan lengkap. Batas waktu yang melewati tahun itu bisa keliru. Isi sesuai SKB 3 Menteri.</p>}
      {emailGagalPada() > 0 && <p className="peringatan keras">Email terakhir gagal dikirim pada {waktuLokal(new Date(emailGagalPada()))}. Selama belum pulih, tidak ada yang bisa menerima kode masuk. Periksa server email.</p>}
      {!antreanSehat() && <p className="peringatan keras">Antrean pekerjaan sedang berhenti, sehingga notifikasi dan pemindaian berkas tertunda. Minta pengelola server memeriksanya.</p>}
      {gagal > 0 && <p className="peringatan keras">{gagal} notifikasi gagal dikirim dalam 7 hari terakhir. Periksa server email dan sambungan internet server.</p>}
      <ul className="daftar">{butir.map(([ke, nama, ket]) => <li key={ke}><Link className="butir satu-kolom" href={ke}><strong>{nama}</strong><span className="redup kecil">{ket}</span></Link></li>)}</ul>
    </div>
  );
}
