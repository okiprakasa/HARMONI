"use client";
import { useState } from "react";
import { Galat, Isian } from "./isian";
import { useKirim } from "./kirim";

type Hasil = { ke?: string; lanjut?: "authenticator" };
export function FormMasuk() {
  const { sibuk, galat: g, setGalat, jalankan } = useKirim();
  const [email, setEmail] = useState("");
  const [langkah, setLangkah] = useState<"email" | "kode" | "authenticator">("email");
  const [cadangan, setCadangan] = useState(false);
  // Ajakan masuk di tab baru tidak berlaku di layar masuk sendiri.
  const galat = g && { ...g, masuk: false }, habis = langkah === "authenticator" && Boolean(g?.masuk);
  const ke = (l: typeof langkah) => { setGalat(null); setCadangan(false); setLangkah(l); };
  const kirimKode = (alamat: string) => async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const h = await jalankan<Hasil>(alamat, { email, kode: new FormData(e.currentTarget).get("kode") });
    if (h?.ke) location.assign(h.ke);
    else if (h?.lanjut) ke(h.lanjut);
  };
  if (langkah === "email") return (
    <form key="email" className="tumpuk lembar" noValidate onSubmit={async (e) => { e.preventDefault(); if (await jalankan("/api/masuk/mulai", { email })) ke("kode"); }}>
      <Isian nama="email" type="email" label="Email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} galat={galat} />
      <Galat galat={galat} kolom={["email"]} />
      <div><button className="tombol utama" disabled={sibuk}>{sibuk ? "Mengirim" : "Kirim kode masuk"}</button></div>
    </form>
  );
  if (langkah === "kode") return (
    <form key="kode" className="tumpuk lembar" noValidate onSubmit={kirimKode("/api/masuk/selesai")}>
      <p>Bila <strong>{email}</strong> terdaftar, kode 6 angka sudah dikirim ke sana. Kode berlaku beberapa menit.</p>
      <Isian nama="kode" label="Kode masuk" className="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus />
      <Galat galat={galat} />
      <div className="baris">
        <button className="tombol utama" disabled={sibuk}>{sibuk ? "Memeriksa" : "Masuk"}</button>
        <button type="button" className="tombol polos" onClick={() => ke("email")}>Ganti email atau minta kode baru</button>
      </div>
    </form>
  );
  return (
    <form key={cadangan ? "cadangan" : "authenticator"} className="tumpuk lembar" noValidate onSubmit={kirimKode("/api/masuk/authenticator")}>
      <p>{cadangan ? "Isi salah satu kode cadangan yang Anda simpan. Setiap kode hanya bisa dipakai sekali." : "Kode email benar. Sekarang buka aplikasi authenticator di HP, lalu isi 6 angka untuk HARMONI."}</p>
      {cadangan
        ? <Isian nama="kode" label="Kode cadangan" className="kode" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={13} autoFocus galat={galat} />
        : <Isian nama="kode" label="Kode authenticator" className="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus galat={galat} />}
      <Galat galat={galat} kolom={["kode"]} />
      <div className="baris">
        {habis ? <button type="button" className="tombol utama" onClick={() => ke("email")}>Minta kode email baru</button> : <>
          <button className="tombol utama" disabled={sibuk}>{sibuk ? "Memeriksa" : "Masuk"}</button>
          <button type="button" className="tombol polos" onClick={() => { setGalat(null); setCadangan(!cadangan); }}>{cadangan ? "Pakai kode authenticator" : "HP tidak ada? Pakai kode cadangan"}</button>
        </>}
      </div>
      <p className="redup kecil">HP dan kode cadangan hilang? Pegawai menghubungi admin, importir menghubungi petugas TU.</p>
      {!habis && <div><button type="button" className="tombol polos" onClick={() => ke("email")}>Mulai dari awal</button></div>}
    </form>
  );
}
