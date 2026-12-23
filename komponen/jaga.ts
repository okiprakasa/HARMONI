"use client";
import { useEffect, useRef } from "react";

export const TANYA_TUTUP = "Isian ini belum disimpan. Tutup dan buang isiannya?";
/** Menjaga formulir panjang: bertanya dulu sebelum isiannya hilang karena pindah halaman. Isinya tidak pernah disimpan di perangkat. */
export function useJaga() {
  const berubah = useRef(false);
  useEffect(() => {
    const tutup = (e: BeforeUnloadEvent) => { if (berubah.current) e.preventDefault(); };
    const klik = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!berubah.current || !a || a.getAttribute("target") === "_blank" || e.ctrlKey || e.metaKey) return;
      if (confirm(TANYA_TUTUP)) berubah.current = false;
      else { e.preventDefault(); e.stopPropagation(); }
    };
    addEventListener("beforeunload", tutup);
    document.addEventListener("click", klik, true);
    return () => { removeEventListener("beforeunload", tutup); document.removeEventListener("click", klik, true); };
  }, []);
  return { tandai: () => { berubah.current = true; }, lepas: () => { berubah.current = false; }, boleh: () => !berubah.current || confirm(TANYA_TUTUP) };
}
