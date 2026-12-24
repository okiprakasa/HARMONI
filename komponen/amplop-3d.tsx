"use client";
import { useEffect, useRef, type PointerEvent } from "react";

export type KeadaanAmplop = "diam" | "terbuka" | "membaca" | "selesai";
/** Amplop naskah dari CSS, tanpa pustaka 3D. Hiasan: keadaannya selalu tertulis juga sebagai teks di dekatnya. */
export function Amplop3D({ keadaan = "diam", besar }: { keadaan?: KeadaanAmplop; besar?: boolean }) {
  const amplop = useRef<HTMLDivElement>(null);
  const miring = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const k = e.currentTarget.getBoundingClientRect();
    amplop.current?.style.setProperty("--toleh", `${((e.clientX - k.left) / k.width - 0.5) * 44}deg`);
    amplop.current?.style.setProperty("--tunduk", `${(0.5 - (e.clientY - k.top) / k.height) * 30}deg`);
  };
  const lurus = () => { amplop.current?.style.removeProperty("--toleh"); amplop.current?.style.removeProperty("--tunduk"); };
  return (
    <div className={besar ? "amplop-3d besar" : "amplop-3d"} data-keadaan={keadaan} aria-hidden="true" onPointerMove={miring} onPointerLeave={lurus}>
      <div className="amplop" ref={amplop}>
        <i className="amplop-belakang" />
        <div className="amplop-surat"><i /><i /><i /><i /><b /><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9" /></svg></div>
        <i className="amplop-depan" />
        <i className="amplop-tutup" />
      </div>
    </div>
  );
}

/** Layar penuh selama berkas diseret. Memakai popover supaya tampil juga di atas jendela yang sedang terbuka. */
export function LayarJatuh({ seret, teks }: { seret: boolean; teks: string }) {
  const layar = useRef<HTMLDivElement>(null);
  useEffect(() => { if (seret) layar.current?.showPopover?.(); else if (layar.current?.matches(":popover-open")) layar.current.hidePopover(); }, [seret]);
  return <div ref={layar} popover="manual" className="layar-jatuh">{seret && <div><Amplop3D keadaan="terbuka" besar /><strong>Lepaskan di mana saja</strong><span>{teks}</span></div>}</div>;
}

/** Cap yang turun sekali saat simpanan berhasil. */
export const Cap3D = () => <span className="cap-3d" aria-hidden="true"><i className="cap-jejak"><svg viewBox="0 0 24 24"><path d="m6.5 12.5 3.7 3.7 7.3-8" /></svg></i><i className="cap-gagang" /></span>;
