"use client";
import { useRef, useState } from "react";
import type { TampilLuar } from "@/lib/layanan/tampil";
import { Alur3D } from "./alur-3d";
import { GarisJejak } from "./garis-jejak";
import { Galat, Isian } from "./isian";
import { bacaForm, useKirim } from "./kirim";
import { RincianLuar } from "./rincian-luar";

export function FormLacak() {
  const { sibuk, galat, jalankan } = useKirim();
  const [hasil, setHasil] = useState<TampilLuar | null>(null);
  const judul = useRef<HTMLHeadingElement>(null);
  return (
    <>
      <form
        className="tumpuk lembar" noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          setHasil(null);
          const h = await jalankan<TampilLuar>("/api/lacak", bacaForm(e.currentTarget));
          if (h) { setHasil(h); requestAnimationFrame(() => judul.current?.focus()); }
        }}
      >
        <div className="kisi">
          <Isian nama="id_nadine" label="ID Nadine permohonan" inputMode="numeric" autoComplete="off" galat={galat} bantu="Tercantum di email pendaftaran." />
          <Isian nama="kode" label="Kode verifikasi" className="kode" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={12} galat={galat} bantu="6 huruf dan angka." />
        </div>
        <Galat galat={galat} kolom={["id_nadine", "kode"]} />
        <div><button className="tombol utama" disabled={sibuk}>{sibuk ? "Mencari" : "Lacak permohonan"}</button></div>
      </form>
      {hasil && (
        <section className="lembar">
          <h2 ref={judul} tabIndex={-1}>Permohonan {hasil.id_nadine}: {hasil.tahap}</h2>
          {hasil.jejak.length > 0 && <Alur3D tahap={hasil.jejak.at(-1)!.tahap} pernah={hasil.jejak.map((j) => j.tahap)} />}
          <GarisJejak titik={hasil.jejak} />
          <RincianLuar d={hasil} />
        </section>
      )}
    </>
  );
}
