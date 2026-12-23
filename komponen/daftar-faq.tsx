"use client";
import { useState } from "react";
import { tglPanjang } from "@/lib/waktu";
export type ButirFaq = { id: string; topik: string; pertanyaan: string; jawaban: string; dasar: string; mutakhir: string };
export function DaftarFaq({ butir }: { butir: ButirFaq[] }) {
  const [q, setQ] = useState("");
  const kata = q.toLowerCase().split(/\s+/).filter(Boolean);
  const cocok = butir.filter((b) => { const t = `${b.pertanyaan} ${b.jawaban} ${b.dasar} ${b.topik}`.toLowerCase(); return kata.every((k) => t.includes(k)); });
  const topik = [...new Set(cocok.map((b) => b.topik))];
  return (
    <div className="tumpuk">
      <div className="isian"><label htmlFor="cari-faq">Cari pertanyaan</label><input id="cari-faq" type="search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {topik.map((t) => (
        <section key={t} className="lembar">
          <h2>{t}</h2>
          {cocok.filter((b) => b.topik === t).map((b) => (
            <details key={b.id} className="tanya" open={kata.length > 0 || undefined}>
              <summary>{b.pertanyaan}</summary>
              <div className="jawab"><p style={{ whiteSpace: "pre-line" }}>{b.jawaban}</p><p className="redup kecil">Dasar: {b.dasar}. Dimutakhirkan {tglPanjang(b.mutakhir)}.</p></div>
            </details>
          ))}
        </section>
      ))}
      {!cocok.length && <p className="lembar">{q ? "Tidak ada pertanyaan yang cocok. Coba kata lain." : "Belum ada FAQ yang disetujui."}</p>}
    </div>
  );
}
