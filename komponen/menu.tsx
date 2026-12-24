"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import type { Menu as Butir } from "@/lib/menu";
import { tandaiMenu } from "./halaman";
import { Ikon } from "./ikon";

/** Ada selama halaman tujuan dimuat. Gaya `.menunggu` memindahkan sorotan menu dan menampilkan kerangka halaman tanpa menunggu server. */
function Menunggu() {
  return useLinkStatus().pending ? <span className="menunggu"><span className="sr">Memuat</span></span> : null;
}

export function Menu({ butir }: { butir: Butir[] }) {
  const jalur = usePathname();
  const di = (ke?: string) => Boolean(ke) && (jalur === ke || (ke !== "/" && jalur.startsWith(`${ke}/`)));
  const cocok = butir.filter((b) => di(b.ke) || b.juga?.some(di)).sort((a, b) => b.ke.length - a.ke.length)[0];
  const kini = cocok ? butir.indexOf(cocok) : -1;
  return (
    <nav className="menu" aria-label="Menu utama">
      <ul>
        {butir.map((b, i) => (
          <li key={b.ke}><Link href={b.ke} transitionTypes={["menu"]} onNavigate={() => tandaiMenu(b.ke, i < kini ? -1 : 1)} aria-current={b === cocok ? "page" : undefined}><span className="wadah-ikon"><Ikon nama={b.ikon} /></span><span className="nama-menu">{b.nama}</span><Menunggu /></Link></li>
        ))}
      </ul>
    </nav>
  );
}
