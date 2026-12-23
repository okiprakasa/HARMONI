"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Menu as Butir } from "@/lib/menu";

export function Menu({ butir }: { butir: Butir[] }) {
  const jalur = usePathname();
  const cocok = butir.filter((b) => jalur === b.ke || (b.ke !== "/" && jalur.startsWith(`${b.ke}/`))).sort((a, b) => b.ke.length - a.ke.length)[0];
  return (
    <nav className="menu" aria-label="Menu utama">
      <ul>
        {butir.map((b) => (
          <li key={b.ke}><Link href={b.ke} aria-current={b === cocok ? "page" : undefined}>{b.nama}</Link></li>
        ))}
      </ul>
    </nav>
  );
}
