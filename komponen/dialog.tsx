"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { TANYA_TUTUP } from "./jaga";
/** Isinya hanya ada di halaman saat terbuka, sehingga id isian tidak pernah kembar. Fokus kembali ke tombol pembukanya. */
export function Dialog({ buka, ...lain }: { buka: boolean; tutup: () => void; judul: string; children: ReactNode }) {
  return buka ? <Isi {...lain} /> : null;
}
function Isi({ tutup, judul, children }: { tutup: () => void; judul: string; children: ReactNode }) {
  const berubah = useRef(false);
  useEffect(() => {
    const asal = kembali;
    return () => { if (asal?.isConnected) asal.focus(); };
  }, []);
  return <dialog aria-label={judul} onClose={tutup} onInput={() => { berubah.current = true; }} onCancel={(e) => { if (e.target === e.currentTarget && berubah.current && !confirm(TANYA_TUTUP)) e.preventDefault(); }} ref={(d) => { if (d && !d.open) { kembali = document.activeElement as HTMLElement | null; d.showModal(); } }}>{children}</dialog>;
}
let kembali: HTMLElement | null = null;
