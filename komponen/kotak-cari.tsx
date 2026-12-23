"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { HasilCari } from "@/lib/layanan/tampil";
import { tglPendek } from "@/lib/waktu";
import { kirim } from "./kirim";

export function KotakCari({ awal, bantu }: { awal: HasilCari[]; bantu: string }) {
  const [q, setQ] = useState("");
  const [hasil, setHasil] = useState(awal);
  const [galat, setGalat] = useState("");
  const urutan = useRef(0);
  useEffect(() => {
    const kata = q.trim();
    const ini = ++urutan.current;
    if (!kata) { setHasil(awal); setGalat(""); return; }
    const t = setTimeout(async () => {
      const j = await kirim<HasilCari[]>("/api/cari", { q: kata });
      if (ini !== urutan.current) return; // jawaban lama diabaikan
      setGalat(j.ok ? "" : j.galat);
      if (j.ok) setHasil(j.data);
    }, 180);
    return () => clearTimeout(t);
  }, [q, awal]);
  return (
    <div className="tumpuk">
      <div className="isian">
        <label htmlFor="cari">Cari permohonan</label>
        <input id="cari" type="search" autoFocus autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} aria-describedby="cari-bantu" />
        <small id="cari-bantu">{bantu}</small>
      </div>
      {galat && <p className="galat" role="alert">{galat}</p>}
      <section className="rapat" aria-live="polite">
        <h2>{q.trim() ? `${hasil.length} permohonan cocok` : "Permohonan terbaru"}</h2>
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
        ) : <p className="lembar">Tidak ada permohonan yang cocok. Coba sebagian nama atau nomornya saja.</p>}
      </section>
    </div>
  );
}
