import type { InputHTMLAttributes, ReactNode } from "react";
import type { GalatKirim } from "./kirim";

type Dasar = { nama: string; label: string; bantu?: ReactNode; galat?: GalatKirim | null; penuh?: boolean; kunci?: string };

export function Bungkus({ nama, label, bantu, galat, penuh, kunci = nama, children }: Dasar & { children: ReactNode }) {
  return (
    <div className={penuh ? "isian penuh" : "isian"}>
      <label htmlFor={kunci}>{label}</label>
      {children}
      {bantu && <small id={`${kunci}-bantu`}>{bantu}</small>}
      {galat?.kolom === nama && <span className="galat" id={`${kunci}-galat`}>{galat.galat}</span>}
    </div>
  );
}

export function sifat(nama: string, galat?: GalatKirim | null, bantu?: unknown, kunci = nama) {
  const salah = galat?.kolom === nama;
  return { id: kunci, name: nama, "aria-invalid": salah || undefined, "aria-describedby": [bantu && `${kunci}-bantu`, salah && `${kunci}-galat`].filter(Boolean).join(" ") || undefined };
}

export function Isian({ nama, label, bantu, galat, penuh, kunci, ...lain }: Dasar & Omit<InputHTMLAttributes<HTMLInputElement>, "name" | "id">) {
  return <Bungkus {...{ nama, label, bantu, galat, penuh, kunci }}><input {...sifat(nama, galat, bantu, kunci)} {...lain} /></Bungkus>;
}

/** Galat umum, atau galat kolom yang tidak punya tempat sendiri. */
export function Galat({ galat, kolom = [] }: { galat: GalatKirim | null; kolom?: string[] }) {
  if (!galat || (galat.kolom && kolom.includes(galat.kolom))) return null;
  return <p className="galat" role="alert">{galat.galat}{galat.masuk && <> Isian Anda masih ada di halaman ini. <a href="/masuk" target="_blank" rel="noopener">Masuk di tab baru</a>, lalu simpan lagi di sini.</>}</p>;
}
