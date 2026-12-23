"use client";
import { useEffect, type ReactNode } from "react";
/** Isinya hanya ada di halaman saat terbuka, sehingga id isian tidak pernah kembar. Fokus kembali ke tombol pembukanya. */
export function Dialog({ buka, ...lain }: { buka: boolean; tutup: () => void; judul: string; children: ReactNode }) {
  return buka ? <Isi {...lain} /> : null;
}
function Isi({ tutup, judul, children }: { tutup: () => void; judul: string; children: ReactNode }) {
  useEffect(() => {
    const asal = kembali;
    return () => { if (asal?.isConnected) asal.focus(); };
  }, []);
  return <dialog aria-label={judul} onClose={tutup} ref={(d) => { if (d && !d.open) { kembali = document.activeElement as HTMLElement | null; d.showModal(); } }}>{children}</dialog>;
}
let kembali: HTMLElement | null = null;
