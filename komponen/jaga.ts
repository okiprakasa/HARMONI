"use client";
import { useEffect, useRef } from "react";

/**
 * Bertanya sebelum isian dibuang. Dibuat sendiri, bukan `confirm` bawaan: tepat setelah menempel, Safari di iPhone membatalkan `confirm` tanpa menampilkannya,
 * dan tombol bawaannya mengikuti bahasa HP.
 */
export function bolehBuang(): Promise<boolean> {
  if (document.querySelector("dialog.tanya")) return Promise.resolve(false);
  return new Promise((jawab) => {
    const d = document.createElement("dialog"), kalimat = document.createElement("p"), baris = document.createElement("div");
    const selesai = (buang: boolean) => { d.close(); d.remove(); jawab(buang); };
    const tombol = (teks: string, buang: boolean, kelas: string) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = kelas; b.textContent = teks;
      b.onclick = () => selesai(buang);
      return b;
    };
    d.className = "tanya";
    d.setAttribute("role", "alertdialog");
    d.setAttribute("aria-labelledby", kalimat.id = "tanya-buang");
    kalimat.textContent = "Isian ini belum disimpan. Tutup dan buang isiannya?";
    baris.className = "baris";
    baris.append(tombol("Lanjut mengisi", false, "tombol"), tombol("Buang isian", true, "tombol bahaya"));
    d.append(kalimat, baris);
    d.oncancel = (e) => { e.preventDefault(); selesai(false); };
    d.onclose = () => selesai(false);
    document.body.append(d);
    d.showModal();
  });
}
/** Menjaga formulir panjang: bertanya dulu sebelum isiannya hilang karena pindah halaman. Isinya tidak pernah disimpan di perangkat. */
export function useJaga() {
  const berubah = useRef(false);
  useEffect(() => {
    const tutup = (e: BeforeUnloadEvent) => { if (berubah.current) e.preventDefault(); };
    const klik = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!berubah.current || !a || a.getAttribute("target") === "_blank" || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      void bolehBuang().then((ya) => { if (ya) { berubah.current = false; (a as HTMLElement).click(); } });
    };
    addEventListener("beforeunload", tutup);
    document.addEventListener("click", klik, true);
    return () => { removeEventListener("beforeunload", tutup); document.removeEventListener("click", klik, true); };
  }, []);
  return { tandai: () => { berubah.current = true; }, lepas: () => { berubah.current = false; }, boleh: async () => !berubah.current || bolehBuang() };
}
