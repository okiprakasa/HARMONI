"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, ViewTransition, type ReactNode } from "react";
import { Ikon } from "./ikon";

type Jalan = { tumpukan: string[]; arah: "maju" | "mundur" | "geser" };
/** Halaman yang sudah dilewati di kunjungan ini, supaya tombol kembali menuju tempat asalnya dan gerakannya searah. */
function useJalan(menu: string[]): Jalan {
  const jalur = usePathname();
  const [j, setJ] = useState<Jalan>({ tumpukan: [jalur], arah: "geser" });
  if (j.tumpukan.at(-1) === jalur) return j;
  const ke = j.tumpukan.lastIndexOf(jalur);
  const baru: Jalan = menu.includes(jalur) ? { tumpukan: [jalur], arah: ke >= 0 ? "mundur" : "geser" } : ke >= 0 ? { tumpukan: j.tumpukan.slice(0, ke + 1), arah: "mundur" } : { tumpukan: [...j.tumpukan, jalur].slice(-20), arah: "maju" };
  setJ(baru);
  return baru;
}

let lewatMenu: { ke: string; arah: number } | null = null;
/** Dipanggil saat menu diketuk, supaya halaman tujuannya masuk dari sisi yang sesuai. */
export const tandaiMenu = (ke: string, arah: number) => { lewatMenu = { ke, arah }; };
/** Pindah menu tidak memakai ViewTransition, karena ketukan berikutnya harus menunggu gerakan sebelumnya selesai. */
const GERAK = { menu: "none", default: "halaman" };

/** Isi halaman bergeser seperti aplikasi HP: maju dari kanan, kembali dari kiri. Peramban tanpa dukungan langsung berganti. */
export function Halaman({ menu, children }: { menu: string[]; children: ReactNode }) {
  const jalur = usePathname(), { arah } = useJalan(menu), wadah = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { document.documentElement.dataset.arah = arah; }, [arah, jalur]);
  useLayoutEffect(() => {
    const m = lewatMenu;
    lewatMenu = null;
    if (m?.ke !== jalur || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    wadah.current?.animate([{ opacity: 0, transform: `translateX(${m.arah * 28}px)` }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
  }, [jalur]);
  return (
    <>
      <div className="kerangka" aria-hidden="true"><i /><i /><i /><i /></div>
      <ViewTransition key={jalur} enter={GERAK} exit={GERAK} default="none"><div className="halaman" ref={wadah}>{children}</div></ViewTransition>
    </>
  );
}

const induk = (jalur: string, beranda: string) => {
  const atas = jalur.replace(/\/[^/]+$/, "");
  return !atas || atas === "/permohonan" ? beranda : atas;
};
export function Kembali({ menu, beranda }: { menu: string[]; beranda: string }) {
  const jalur = usePathname(), { tumpukan } = useJalan(menu);
  if (menu.includes(jalur) || jalur === "/") return null;
  return <Link className="kembali" href={tumpukan.at(-2) ?? induk(jalur, beranda)} aria-label="Kembali"><Ikon nama="kembali" /></Link>;
}

/** Garis di tepi atas selama halaman berikutnya dimuat, supaya setiap ketukan langsung terasa ditanggapi. */
export function GarisMuat() {
  const jalur = usePathname();
  const [ke, setKe] = useState<string | null>(null);
  useEffect(() => {
    const ketuk = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.target || a.hasAttribute("download") || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const u = new URL(a.href);
      if (u.origin !== location.origin || u.pathname.startsWith("/api/") || u.pathname === location.pathname) return;
      setKe(u.pathname);
      setTimeout(() => setKe((x) => (x === u.pathname ? null : x)), 10_000);
    };
    document.addEventListener("click", ketuk);
    return () => document.removeEventListener("click", ketuk);
  }, []);
  return ke && ke !== jalur ? <div className="garis-muat" aria-hidden="true" /> : null;
}
