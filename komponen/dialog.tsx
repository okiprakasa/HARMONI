"use client";
import type { ReactNode } from "react";
/** Isinya hanya ada di halaman saat terbuka, sehingga id isian tidak pernah kembar. */
export function Dialog({ buka, tutup, judul, children }: { buka: boolean; tutup: () => void; judul: string; children: ReactNode }) {
  if (!buka) return null;
  return <dialog aria-label={judul} onClose={tutup} ref={(d) => { if (d && !d.open) d.showModal(); }}>{children}</dialog>;
}
