"use client";
import { useRef, useState } from "react";
import type { HasilBaris } from "@/lib/layanan/impor";
import { Galat, Isian } from "./isian";
import { useKirim } from "./kirim";
type Hasil = { simpan: boolean; hasil: HasilBaris[] };
export function FormImpor() {
  const { sibuk, galat, jalankan } = useKirim();
  const form = useRef<HTMLFormElement>(null);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const kirim = async (simpan: boolean) => {
    const f = new FormData(form.current!);
    f.set("simpan", simpan ? "ya" : "tidak");
    setHasil(await jalankan<Hasil>("/api/impor", f));
  };
  const benar = hasil?.hasil.filter((h) => !h.masalah).length ?? 0;
  const masalah = hasil?.hasil.filter((h) => h.masalah) ?? [];
  const siap = hasil && !hasil.simpan && benar > 0;
  return (
    <>
      <form ref={form} className="tumpuk lembar" onSubmit={(e) => { e.preventDefault(); void kirim(false); }}>
        <Isian nama="berkas" type="file" accept=".xlsx" label="Berkas Excel" galat={galat} onChange={() => setHasil(null)} bantu="Format XLSX, paling banyak 1.000 baris." />
        <Galat galat={galat} kolom={["berkas"]} />
        <div className="baris"><button className={siap ? "tombol" : "tombol utama"} disabled={sibuk}>{sibuk ? "Memproses" : "Periksa berkas"}</button>{siap && <button type="button" className="tombol utama" disabled={sibuk} onClick={() => void kirim(true)}>Impor {benar} baris yang benar</button>}</div>
      </form>
      {hasil && (
        <section className="lembar" aria-live="polite">
          <h2>{hasil.simpan ? `${benar} baris diimpor` : `${benar} baris siap diimpor`}, {masalah.length} bermasalah</h2>
          {masalah.length > 0 && <table className="lipat"><thead><tr><th>Baris</th><th>ID Nadine</th><th>Masalah</th></tr></thead><tbody>{masalah.map((m) => <tr key={m.baris}><td data-nama="Baris">{m.baris}</td><td data-nama="ID Nadine">{m.id_nadine || "Kosong"}</td><td data-nama="Masalah">{m.masalah}</td></tr>)}</tbody></table>}
        </section>
      )}
    </>
  );
}
