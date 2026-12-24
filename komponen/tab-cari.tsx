import Link from "next/link";
/** Permohonan dan pustaka dicari dari satu tempat, supaya menu tetap empat pilihan. */
export const TabCari = ({ kini }: { kini: "/cari" | "/pustaka" }) => (
  <nav className="tab" aria-label="Yang dicari">
    {([["/cari", "Permohonan"], ["/pustaka", "Pustaka"]] as const).map(([ke, nama]) => <Link key={ke} href={ke} aria-current={ke === kini ? "page" : undefined}>{nama}</Link>)}
  </nav>
);
/** Pekerjaan analis: permohonan PKSI, dan urusan lain yang naskahnya dikumpulkan per topik. */
export const TabBerkas = ({ kini }: { kini: "/berkas" | "/topik" }) => (
  <nav className="tab" aria-label="Pekerjaan">
    {([["/berkas", "Permohonan PKSI"], ["/topik", "Topik"]] as const).map(([ke, nama]) => <Link key={ke} href={ke} aria-current={ke === kini ? "page" : undefined}>{nama}</Link>)}
  </nav>
);
