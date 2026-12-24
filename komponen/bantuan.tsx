"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BANTUAN } from "@/lib/panduan";
import { Dialog } from "./dialog";
import { Ikon } from "./ikon";

/** Tombol tanda tanya di kepala halaman. Isinya mengikuti layar yang sedang dibuka. */
export function Bantuan() {
  const jalur = usePathname();
  const [buka, setBuka] = useState(false);
  useEffect(() => setBuka(false), [jalur]);
  const cocok = BANTUAN.filter(([awalan]) => jalur === awalan || (awalan !== "/" && jalur.startsWith(`${awalan}/`))).sort((a, b) => b[0].length - a[0].length)[0];
  return (
    <>
      <button type="button" className="tombol-kepala" aria-label="Bantuan halaman ini" onClick={() => setBuka(true)}><Ikon nama="bantuan" /></button>
      <Dialog buka={buka} tutup={() => setBuka(false)} judul="Bantuan">
        <div className="tumpuk">
          <h2>{cocok?.[1] ?? "Bantuan"}</h2>
          {cocok ? <ol className="langkah-bantuan">{cocok[2].map((t) => <li key={t}>{t}</li>)}</ol> : <p>Panduan lengkap menjelaskan alur permohonan dan langkah kerja sesuai peran Anda.</p>}
          <div className="baris"><Link className="tombol utama" href="/panduan">Buka panduan lengkap</Link><button type="button" className="tombol" onClick={() => setBuka(false)}>Tutup</button></div>
        </div>
      </Dialog>
    </>
  );
}

const KUNCI = "harmoni-sudah-kenal";
/** Ajakan melihat panduan bagi yang baru pertama membuka aplikasi. Yang disimpan di perangkat hanya tanda sudah ditutup. */
export function KartuMulai() {
  const [tampil, setTampil] = useState(false);
  useEffect(() => { try { setTampil(!localStorage.getItem(KUNCI)); } catch { /* penyimpanan peramban dimatikan */ } }, []);
  if (!tampil) return null;
  const tutup = () => { try { localStorage.setItem(KUNCI, "ya"); } catch { /* tidak apa-apa */ } setTampil(false); };
  return (
    <aside className="kartu-mulai" aria-label="Panduan singkat">
      <span className="wadah-ikon"><Ikon nama="bantuan" /></span>
      <div><strong>Baru memakai HARMONI?</strong><Link href="/panduan" onClick={tutup}>Lihat cara kerjanya</Link></div>
      <button type="button" className="tombol-ikon" aria-label="Tutup ajakan panduan" onClick={tutup}><Ikon nama="tutup" /></button>
    </aside>
  );
}
