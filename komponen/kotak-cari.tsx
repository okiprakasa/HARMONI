"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { HasilCari } from "@/lib/layanan/tampil";
import { tglPendek } from "@/lib/waktu";
import { kirim } from "./kirim";

/** Kata terakhir disimpan di tab ini saja, supaya daftar tidak hilang setelah membuka satu berkas. Dihapus saat keluar. */
export const KUNCI_CARI = "harmoni-cari";
const MAKS = 30;
export function KotakCari({ awal, bantu, children }: { awal: HasilCari[]; bantu: string; children?: ReactNode }) {
  const [q, setQ] = useState("");
  const [hasil, setHasil] = useState(awal);
  const [galat, setGalat] = useState("");
  const [mencari, setMencari] = useState(false);
  const urutan = useRef(0);
  useEffect(() => { setQ(sessionStorage.getItem(KUNCI_CARI) ?? ""); }, []);
  const ganti = (s: string) => { setQ(s); sessionStorage.setItem(KUNCI_CARI, s); };
  useEffect(() => {
    const kata = q.trim();
    const ini = ++urutan.current;
    if (!kata) { setHasil(awal); setGalat(""); setMencari(false); return; }
    setMencari(true);
    const t = setTimeout(async () => {
      const j = await kirim<HasilCari[]>("/api/cari", { q: kata });
      if (ini !== urutan.current) return; // jawaban lama diabaikan
      setMencari(false);
      setGalat(j.ok ? "" : j.galat);
      if (j.ok) setHasil(j.data);
    }, 300);
    return () => clearTimeout(t);
  }, [q, awal]);
  const kata = q.trim();
  const judul = !kata ? "Permohonan terbaru" : mencari ? "Mencari" : hasil.length === MAKS ? `${MAKS} permohonan pertama yang cocok` : `${hasil.length} permohonan cocok`;
  return (
    <div className="tumpuk">
      <div className="isian">
        <label htmlFor="cari">Cari permohonan</label>
        <input id="cari" type="search" autoFocus autoComplete="off" value={q} onChange={(e) => ganti(e.target.value)} aria-describedby="cari-bantu" />
        <small id="cari-bantu">{bantu}</small>
      </div>
      {galat && <p className="galat" role="alert">{galat}</p>}
      {!kata && children}
      {!galat && <section className="rapat" aria-busy={mencari}>
        <h2 aria-live="polite">{judul}</h2>
        {kata && !mencari && hasil.length === MAKS && <p className="redup kecil">Tambah kata atau angka untuk mempersempit hasil.</p>}
        {hasil.length ? (
          <ul className="daftar">
            {hasil.map((h) => (
              <li key={h.id}>
                <Link className="butir" href={`/permohonan/${h.id}`} prefetch={false}>
                  <div><strong>{h.id_nadine}</strong></div>
                  <div>{h.barang ?? "Permohonan PKSI"}<div className="redup kecil">{[h.perusahaan, h.nomor_pksi, h.analis].filter(Boolean).join(", ")}</div></div>
                  <div>
                    {h.dibatalkan ? <span className="tanda biasa">Dibatalkan</span> : <strong>{h.tahap}</strong>}
                    <div className="redup kecil">{h.status && h.status !== h.tahap ? `${h.status}, ` : ""}{tglPendek(h.tanggal)}</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : !mencari && <p className="lembar">{kata ? "Tidak ada permohonan yang cocok. Coba sebagian nama atau nomornya saja." : "Belum ada permohonan."}</p>}
      </section>}
    </div>
  );
}
