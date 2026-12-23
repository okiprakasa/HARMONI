"use client";
import { useEffect, useState } from "react";

/** masuk: sesinya habis, jadi isian disimpan ulang setelah masuk lagi. */
export type GalatKirim = { galat: string; kolom?: string; masuk?: boolean };
export type Jawaban<T> = { ok: true; data: T } | ({ ok: false } & GalatKirim);

export async function kirim<T = unknown>(alamat: string, isi: unknown, cara = "POST"): Promise<Jawaban<T>> {
  try {
    const berkas = isi instanceof FormData;
    const r = await fetch(alamat, { method: cara, headers: berkas ? undefined : { "Content-Type": "application/json" }, body: berkas ? isi : JSON.stringify(isi) });
    const data = await r.json().catch(() => ({}));
    if (r.ok) return { ok: true, data: data as T };
    return { ok: false, galat: data.galat ?? "Server belum bisa menjawab. Coba lagi sebentar lagi.", kolom: data.kolom, masuk: r.status === 401 };
  } catch {
    return { ok: false, galat: "Tidak ada sambungan ke server. Periksa jaringan, lalu coba lagi." };
  }
}

/** Mengirim satu isian, mencegah kirim ganda, dan menyimpan pesan galatnya. */
export function useKirim() {
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<GalatKirim | null>(null);
  // Isian yang salah langsung mendapat fokus, dan pembaca layar membacakan pesannya.
  useEffect(() => {
    if (galat?.kolom) (document.querySelector("dialog[open]") ?? document).querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [galat]);
  async function jalankan<T = unknown>(alamat: string, isi: unknown, cara?: string): Promise<T | null> {
    if (sibuk) return null;
    setSibuk(true);
    setGalat(null);
    const j = await kirim<T>(alamat, isi, cara);
    setSibuk(false);
    if (j.ok) return j.data;
    setGalat(j);
    return null;
  }
  return { sibuk, galat, setGalat, jalankan };
}

/** Isi formulir menjadi objek. Kotak centang menjadi benar atau salah. */
export function bacaForm(f: HTMLFormElement): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const e of Array.from(f.elements)) {
    if (e instanceof HTMLInputElement && e.type === "checkbox" && e.name) o[e.name] = e.checked;
    else if (e instanceof HTMLInputElement && e.type === "radio" && e.name) { if (e.checked) o[e.name] = e.value; }
    else if ((e instanceof HTMLInputElement || e instanceof HTMLSelectElement || e instanceof HTMLTextAreaElement) && e.name) o[e.name] = e.value;
  }
  return o;
}
