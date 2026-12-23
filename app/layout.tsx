import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { DaftarSw } from "@/komponen/daftar-sw";
import { Menu } from "@/komponen/menu";
import { PenyediaKabar } from "@/komponen/kabar";
import { MENU, MENU_PUBLIK } from "@/lib/menu";
import { ambilPengguna } from "@/lib/sesi";
import { NAMA_PERAN } from "@/lib/status";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: { default: "HARMONI", template: "%s | HARMONI" },
  description: "Himpunan Arsip dan Monitoring Klasifikasi",
  applicationName: "HARMONI",
  appleWebApp: { capable: true, title: "HARMONI", statusBarStyle: "default" },
  icons: { icon: "/ikon/192.png", apple: "/ikon/apple.png" },
  robots: { index: false },
};
export const viewport: Viewport = { themeColor: "#14294B", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function Tata({ children }: { children: ReactNode }) {
  const p = await ambilPengguna();
  return (
    <html lang="id">
      <body>
        <a className="lewati" href="#isi">Langsung ke isi</a>
        <header className="kepala">
          <Link className="merek" href="/">HARMONI</Link>
          {p && <Link className="siapa" href="/akun">{p.nama}<span>{NAMA_PERAN[p.peran]}{p.seksi ? `, ${p.seksi}` : ""}</span></Link>}
        </header>
        {process.env.MODE_PROTOTIPE && (
          <div className="pita"><p>Prototipe. Semua data di sini fiktif. Jangan memasukkan data atau dokumen asli.</p></div>
        )}
        <PenyediaKabar>
          <div className="badan">
            <Menu butir={p ? MENU[p.peran] : MENU_PUBLIK} />
            <main id="isi">{children}</main>
          </div>
        </PenyediaKabar>
        <DaftarSw />
      </body>
    </html>
  );
}
