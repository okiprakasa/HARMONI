import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { DaftarSw } from "@/komponen/daftar-sw";
import { Bantuan } from "@/komponen/bantuan";
import { GarisMuat, Halaman, Kembali } from "@/komponen/halaman";
import { Lambang } from "@/komponen/ikon";
import { Menu } from "@/komponen/menu";
import { PenyediaKabar } from "@/komponen/kabar";
import { MENU, MENU_PUBLIK } from "@/lib/menu";
import { ambilPengguna, BERANDA } from "@/lib/sesi";
import { NAMA_PERAN } from "@/lib/status";
import UKURAN_IPHONE from "@/lib/ukuran-iphone.json";

export const dynamic = "force-dynamic";
const PEMBUAT = "Oki Matra Prakasa";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: { default: "HARMONI", template: "%s | HARMONI" },
  description: "Himpunan Arsip dan Monitoring Klasifikasi",
  applicationName: "HARMONI",
  appleWebApp: {
    capable: true, title: "HARMONI", statusBarStyle: "default",
    startupImage: UKURAN_IPHONE.map(([w, h, s]) => ({ url: `/ikon/pembuka/${w}x${h}@${s}.png`, media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${s}) and (orientation: portrait)` })),
  },
  // Next hanya menulis penanda umumnya. iPhone baru menampilkan layar pembuka bila penanda Apple juga ada.
  other: { "apple-mobile-web-app-capable": "yes" },
  icons: { icon: "/ikon/192.png", apple: "/ikon/apple.png" },
  robots: { index: false },
  authors: [{ name: PEMBUAT }],
  // Yang tampil saat tautan dibagikan. Sama untuk semua halaman, supaya isi berkas tidak pernah ikut terbawa. Gambarnya dari scripts/pratinjau.mjs.
  openGraph: {
    type: "website", siteName: "HARMONI", locale: "id_ID", title: `HARMONI oleh ${PEMBUAT}`,
    description: "Pelacakan permohonan PKSI dan pustaka klasifikasi barang.",
    images: [{ url: "/ikon/pratinjau.jpg", width: 1200, height: 630, alt: `HARMONI, pelacakan PKSI dan pustaka klasifikasi barang, oleh ${PEMBUAT}` }],
  },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#14294B", colorScheme: "only light", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function Tata({ children }: { children: ReactNode }) {
  const p = await ambilPengguna();
  const butir = p ? MENU[p.peran] : MENU_PUBLIK, menu = butir.map((b) => b.ke);
  const inisial = p?.nama.split(/\s+/).slice(0, 2).map((k) => k[0]).join("").toUpperCase();
  return (
    <html lang="id">
      <body>
        <a className="lewati" href="#isi">Langsung ke isi</a>
        <header className="kepala">
          <Kembali menu={menu} beranda={p ? BERANDA[p.peran] : "/"} />
          <Link className="merek" href="/"><Lambang /><span>HARMONI</span></Link>
          <div className="kanan">
            <Bantuan />
            {p && <Link className="siapa" href="/akun"><span className="teks-siapa">{p.nama}<span>{NAMA_PERAN[p.peran]}{p.seksi ? `, ${p.seksi}` : ""}</span></span><span className="inisial" aria-hidden="true">{inisial}</span></Link>}
          </div>
        </header>
        <GarisMuat />
        <PenyediaKabar>
          <div className="badan">
            <Menu butir={butir} />
            <main id="isi"><Halaman menu={menu}>{children}</Halaman></main>
          </div>
        </PenyediaKabar>
        <DaftarSw />
      </body>
    </html>
  );
}
