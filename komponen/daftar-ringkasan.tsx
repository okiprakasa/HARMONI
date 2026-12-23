"use client";
import { useState } from "react";
import type { RingkasanTayang } from "@/lib/layanan/ringkasan";
import { ratakan } from "@/lib/pustaka/aturan";
import { digitPos } from "@/lib/status";
import { TandaKajian } from "./tanda";
export function DaftarRingkasan({ isi }: { isi: RingkasanTayang[] }) {
  const [q, setQ] = useState("");
  const angka = /^[\d.\s]+$/.test(q.trim()) ? digitPos(q) : "", kata = ratakan(q).trim().split(" ").filter(Boolean);
  const cocok = isi.filter((r) => (angka ? digitPos(r.pos).startsWith(angka) : kata.every((k) => ratakan(`${r.jenis_barang} ${r.alasan}`).includes(k))));
  return (
    <div className="tumpuk">
      <div className="isian"><label htmlFor="cari-ringkasan">Cari jenis barang atau pos</label><input id="cari-ringkasan" type="search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {cocok.length ? <ul className="polosan">{cocok.map((r) => (
        <li key={r.id} className="lembar rapat"><h2 style={{ margin: 0 }}>{r.jenis_barang}</h2><p><strong>Pos {r.pos}</strong></p><p className="tulisan">{r.alasan}</p>
          {["kedaluwarsa", "diganti", "tinjau"].includes(r.keadaan) && <p className="peringatan"><TandaKajian keadaan={r.keadaan} />. {r.keadaan === "kedaluwarsa" ? "Masa berlaku penetapannya sudah habis. Pakai sebagai gambaran saja." : "Jangan dipakai untuk menjawab. Tanyakan dulu kepada analis."}</p>}
        </li>))}</ul> : <p className="lembar">{q ? "Tidak ada ringkasan yang cocok. Coba kata lain." : "Belum ada ringkasan yang disetujui."}</p>}
    </div>
  );
}
