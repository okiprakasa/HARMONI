"use client";
import { useRef, useState, type ReactNode } from "react";
import { Ikon } from "./ikon";
import { kirim } from "./kirim";

/** Mengisi kolom yang ditemukan dan menandainya, supaya mudah diperiksa. Tandanya hilang begitu isinya diubah. */
export function isiFormulir(f: HTMLFormElement, data: Record<string, string | null | undefined>): number {
  let n = 0;
  for (const [nama, nilai] of Object.entries(data)) {
    const e = f.elements.namedItem(nama);
    if (!nilai || !(e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement)) continue;
    e.value = nilai;
    if (e.value !== nilai) continue;
    e.dataset.terisi = "";
    e.addEventListener("input", () => delete e.dataset.terisi, { once: true });
    n++;
  }
  if (n) f.dispatchEvent(new Event("input", { bubbles: true }));
  return n;
}

/** Satu ketukan untuk menempel. Bila peramban tidak mengizinkan, kotak tempel dibuka, dan menutup lagi begitu teksnya dikenali. */
export function Tempel({ nama, terbaca, bantu, utama }: { nama: string; terbaca: (teks: string) => boolean; bantu: string; utama?: boolean }) {
  const [kotak, setKotak] = useState(false), tombol = useRef<HTMLButtonElement>(null);
  // Hasil tempelan dihitung sebagai isian, supaya jendelanya bertanya dulu sebelum menutup.
  const kenali = (teks: string) => {
    const ya = terbaca(teks);
    if (ya) tombol.current?.dispatchEvent(new Event("input", { bubbles: true }));
    return ya;
  };
  const coba = async () => {
    const teks = await navigator.clipboard?.readText?.().catch(() => "");
    setKotak(!(teks?.trim() && kenali(teks)));
  };
  return (
    <div className="tempel">
      <button ref={tombol} type="button" className={utama ? "tombol utama" : "tombol"} onClick={() => void coba()}><Ikon nama="surat" ukuran={20} />{nama}</button>
      {kotak && (
        <div className="isian">
          <label htmlFor="kotak-tempel">Tempel teksnya di sini</label>
          <textarea id="kotak-tempel" rows={3} autoFocus aria-describedby="kotak-tempel-bantu" onInput={(e) => e.stopPropagation()} onChange={(e) => { const t = e.target.value; if (t.trim().length > 5 && kenali(t)) { setKotak(false); tombol.current?.focus(); } }} />
          <small id="kotak-tempel-bantu">{bantu}</small>
        </div>
      )}
    </div>
  );
}

/** Berkas dibaca di server HARMONI sendiri dan tidak disimpan. */
export function BacaBerkas({ nama, untuk, terbaca }: { nama: string; untuk: "permohonan" | "surat"; terbaca: (isi: Record<string, string>, berkas: File) => number }) {
  const pilihan = useRef<HTMLInputElement>(null);
  const [sibuk, setSibuk] = useState(false), [kabar, setKabar] = useState<{ teks: string; galat?: boolean } | null>(null);
  const baca = async (berkas: File) => {
    setSibuk(true); setKabar(null);
    const f = new FormData();
    f.set("berkas", berkas); f.set("untuk", untuk);
    const j = await kirim<{ isi: Record<string, string>; ocr: boolean }>("/api/baca-berkas", f);
    setSibuk(false);
    if (!j.ok) return setKabar({ teks: j.galat, galat: true });
    const n = terbaca(j.data.isi, berkas);
    setKabar({ teks: n ? `${n} isian terisi dari berkas. Periksa yang bertanda kuning${j.data.ocr ? ", karena hasil pindai bisa salah baca" : ""}.` : "Berkas terbaca, tetapi tidak ada isian yang dikenali. Isi sendiri dulu." });
  };
  return (
    <div className="tempel">
      <button type="button" className="tombol" disabled={sibuk} onClick={() => pilihan.current?.click()}><Ikon nama="isi" ukuran={20} />{sibuk ? "Membaca berkas" : nama}</button>
      <input ref={pilihan} type="file" hidden accept=".pdf,.docx,.jpg,.jpeg,.png" aria-label={nama} onInput={(e) => e.stopPropagation()} onChange={(e) => { const b = e.target.files?.[0]; e.target.value = ""; if (b) void baca(b); }} />
      <span role="status" className={kabar?.galat ? "galat" : "kecil"}>{kabar?.teks}</span>
    </div>
  );
}

export const PanelIsi = ({ judul, ket, children }: { judul: string; ket: string; children: ReactNode }) => (
  <section className="panel-isi" aria-label={judul}><div><strong>{judul}</strong><span className="redup kecil">{ket}</span></div><div className="baris">{children}</div></section>
);
