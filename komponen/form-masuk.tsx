"use client";
import { useState } from "react";
import { Galat, Isian } from "./isian";
import { useKirim } from "./kirim";

export function FormMasuk() {
  const { sibuk, galat, setGalat, jalankan } = useKirim();
  const [email, setEmail] = useState("");
  const [terkirim, setTerkirim] = useState(false);
  return !terkirim ? (
    <form key="email" className="tumpuk lembar" noValidate onSubmit={async (e) => { e.preventDefault(); if (await jalankan("/api/masuk/mulai", { email })) setTerkirim(true); }}>
      <Isian nama="email" type="email" label="Email dinas" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} galat={galat} />
      <Galat galat={galat} kolom={["email"]} />
      <div><button className="tombol utama" disabled={sibuk}>{sibuk ? "Mengirim" : "Kirim kode masuk"}</button></div>
    </form>
  ) : (
    <form
      key="kode" className="tumpuk lembar" noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const kode = new FormData(e.currentTarget).get("kode");
        const h = await jalankan<{ ke: string }>("/api/masuk/selesai", { email, kode });
        if (h) location.assign(h.ke);
      }}
    >
      <p>Bila <strong>{email}</strong> terdaftar, kode 6 angka sudah dikirim ke sana. Kode berlaku beberapa menit.</p>
      <Isian nama="kode" label="Kode masuk" className="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus />
      <Galat galat={galat} />
      <div className="baris">
        <button className="tombol utama" disabled={sibuk}>{sibuk ? "Memeriksa" : "Masuk"}</button>
        <button type="button" className="tombol polos" onClick={() => { setGalat(null); setTerkirim(false); }}>Ganti email atau minta kode baru</button>
      </div>
    </form>
  );
}
