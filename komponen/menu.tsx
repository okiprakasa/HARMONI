"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import type { Menu as Butir } from "@/lib/menu";
import { Ikon } from "./ikon";

/** Garis tipis di menu selama halaman berikutnya dimuat. */
function Menunggu() {
  return useLinkStatus().pending ? <span className="menunggu"><span className="sr">Memuat</span></span> : null;
}

export function Menu({ butir }: { butir: Butir[] }) {
  const jalur = usePathname();
  const di = (ke?: string) => Boolean(ke) && (jalur === ke || (ke !== "/" && jalur.startsWith(`${ke}/`)));
  const cocok = butir.filter((b) => di(b.ke) || b.juga?.some(di)).sort((a, b) => b.ke.length - a.ke.length)[0];
  return (
    <nav className="menu" aria-label="Menu utama">
      <ul>
        {butir.map((b) => (
          <li key={b.ke}><Link href={b.ke} aria-current={b === cocok ? "page" : undefined}><span className="wadah-ikon"><Ikon nama={b.ikon} /></span><span>{b.nama}</span><Menunggu /></Link></li>
        ))}
      </ul>
    </nav>
  );
}
