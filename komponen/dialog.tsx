"use client";
import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { bolehBuang } from "./jaga";
/** Isinya hanya ada di halaman saat terbuka, sehingga id isian tidak pernah kembar. Fokus kembali ke tombol pembukanya. Di HP tampil sebagai lembar dari bawah yang bisa ditarik turun. */
export function Dialog({ buka, ...lain }: { buka: boolean; tutup: () => void; judul: string; children: ReactNode }) {
  return buka ? <Isi {...lain} /> : null;
}
function Isi({ tutup, judul, children }: { tutup: () => void; judul: string; children: ReactNode }) {
  const berubah = useRef(false), wadah = useRef<HTMLDialogElement | null>(null), mulai = useRef<number | null>(null), diLuar = useRef(false);
  useEffect(() => {
    const asal = kembali;
    return () => { if (asal?.isConnected) asal.focus(); };
  }, []);
  const cobaTutup = async () => {
    if (!berubah.current || await bolehBuang()) wadah.current?.close();
  };
  const luar = (e: { target: EventTarget; clientX: number; clientY: number }) => {
    const k = wadah.current!.getBoundingClientRect();
    return e.target === wadah.current && (e.clientX < k.left || e.clientX > k.right || e.clientY < k.top || e.clientY > k.bottom);
  };
  const lepas = (e: PointerEvent) => {
    if (mulai.current === null) return;
    const turun = e.clientY - mulai.current;
    mulai.current = null;
    if (turun > 90 && !berubah.current) return wadah.current?.close();
    wadah.current?.style.removeProperty("translate");
    if (turun > 90) void cobaTutup();
  };
  return (
    <dialog
      aria-label={judul} onClose={tutup} onInput={() => { berubah.current = true; }}
      onPointerDown={(e) => { diLuar.current = luar(e); }} onClick={(e) => { if (diLuar.current && luar(e)) void cobaTutup(); }}
      onCancel={(e) => { if (e.target === e.currentTarget && berubah.current) { e.preventDefault(); void cobaTutup(); } }}
      ref={(d) => { wadah.current = d; if (d && !d.open) { kembali = document.activeElement as HTMLElement | null; d.showModal(); } }}
    >
      <div
        className="gagang" aria-hidden="true"
        onPointerDown={(e) => { mulai.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (mulai.current !== null) wadah.current!.style.translate = `0 ${Math.max(0, e.clientY - mulai.current)}px`; }}
        onPointerUp={lepas} onPointerCancel={lepas}
      />
      {children}
    </dialog>
  );
}
let kembali: HTMLElement | null = null;
