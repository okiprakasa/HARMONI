"use client";
import Link from "next/link";
import { useState } from "react";
import { Galat, Isian } from "./isian";
import { bacaForm, useKirim } from "./kirim";

const KOLOM = ["nama", "email", "perusahaan", "nomor_identitas"];
export function FormDaftar() {
  const { sibuk, galat, setGalat, jalankan } = useKirim();
  const [d, setD] = useState<Record<string, string>>({});
  const [langkah, setLangkah] = useState<"isian" | "kode" | "selesai">("isian");
  if (langkah === "selesai")
    return <div className="lembar rapat" role="status"><h2>Pengajuan terkirim</h2><p>TU Dirtek mencocokkan nomor identitas perusahaan Anda. Hasilnya dikirim ke <strong>{d.email}</strong>.</p><p><Link href="/">Kembali ke halaman lacak</Link></p></div>;
  if (langkah === "kode")
    return (
      <form key="kode" className="tumpuk lembar" noValidate onSubmit={async (e) => { e.preventDefault(); if (await jalankan("/api/daftar/selesai", { ...d, ...bacaForm(e.currentTarget) })) setLangkah("selesai"); }}>
        <p>Kode 6 angka sudah dikirim ke <strong>{d.email}</strong>. Masukkan kodenya untuk membuktikan email ini milik Anda.</p>
        <Isian nama="kode" label="Kode pendaftaran" className="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus />
        <Galat galat={galat} />
        <div className="baris"><button className="tombol utama" disabled={sibuk}>{sibuk ? "Memeriksa" : "Kirim pengajuan"}</button><button type="button" className="tombol polos" onClick={() => { setGalat(null); setLangkah("isian"); }}>Ubah data atau minta kode baru</button></div>
      </form>
    );
  return (
    <form key="isian" className="tumpuk lembar" noValidate onSubmit={async (e) => { e.preventDefault(); const isi = bacaForm(e.currentTarget) as Record<string, string>; setD(isi); if (await jalankan("/api/daftar/mulai", isi)) setLangkah("kode"); }}>
      <Isian nama="nama" label="Nama Anda" autoComplete="name" defaultValue={d.nama} galat={galat} />
      <Isian nama="email" type="email" label="Email" autoComplete="email" defaultValue={d.email} bantu="Dipakai untuk masuk dan menerima kabar." galat={galat} />
      <Isian nama="perusahaan" label="Nama perusahaan" autoComplete="organization" defaultValue={d.perusahaan} galat={galat} />
      <Isian nama="nomor_identitas" label="Nomor identitas kepabeanan" autoComplete="off" defaultValue={d.nomor_identitas} bantu="Dicocokkan TU Dirtek sebelum akun aktif." galat={galat} />
      <p className="kecil redup">Data ini dipakai untuk mencocokkan perusahaan dan mengirim kabar. Dengan mengirimnya, Anda mengikuti <Link href="/ketentuan" target="_blank">ketentuan penggunaan dan privasi<span className="sr"> (tab baru)</span></Link>.</p>
      <Galat galat={galat} kolom={KOLOM} />
      <div><button className="tombol utama" disabled={sibuk}>{sibuk ? "Mengirim" : "Kirim kode ke email"}</button></div>
    </form>
  );
}
