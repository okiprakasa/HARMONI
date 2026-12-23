"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import type { Menu as Butir } from "@/lib/menu";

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
          <li key={b.ke}><Link href={b.ke} aria-current={b === cocok ? "page" : undefined}>{b.nama}<Menunggu /></Link></li>
        ))}
      </ul>
    </nav>
  );
}
