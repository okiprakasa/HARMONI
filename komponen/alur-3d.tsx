"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CERITA, LETAK, PETAK } from "@/lib/panduan";
import type { Tahap } from "@/lib/status";
import { Ikon } from "./ikon";

const JARAK = 96, SISI = 66, DEPAN = 96;
/** Balok dengan empat sisi dan satu muka atas, seluruhnya CSS, tanpa pustaka 3D. */
const Balok = ({ x, y, p, l, t, jenis = "", children }: { x: number; y: number; p: number; l: number; t: number; jenis?: string; children?: ReactNode }) => (
  <div className={`balok ${jenis}`} style={{ "--p": `${p}px`, "--l": `${l}px`, "--t": `${t}px`, transform: `translate3d(${x - p / 2}px, ${y - l / 2}px, 0)` } as CSSProperties}>
    <i className="sisi depan" /><i className="sisi belakang" /><i className="sisi kiri" /><i className="sisi kanan" /><i className="muka">{children}</i>
  </div>
);
const letakX = (i: number) => (i - 1.5) * JARAK;

/** Posisi berkas dalam tiga dimensi. Hiasan yang menjelaskan: isinya selalu tertulis juga sebagai teks di dekatnya. */
export function Alur3D({ tahap, pernah = [] }: { tahap: Tahap; pernah?: Tahap[] }) {
  const wadah = useRef<HTMLDivElement>(null), awal = useRef<{ x: number; y: number; z: number; r: number } | null>(null), putar = useRef({ z: -30, r: 56 });
  const { petak, cabang } = LETAK[tahap];
  const lab = cabang === "lab" || pernah.includes("uji_laboratorium"), data = cabang === "data" || pernah.includes("menunggu_data");
  const x = letakX(petak) + (cabang ? (cabang === "lab" ? -JARAK / 2 : JARAK / 2) * (lab && data ? 1 : 0) : 0), y = cabang ? DEPAN : 0;
  const atur = (z: number, r: number) => {
    putar.current = { z: Math.max(-75, Math.min(35, z)), r: Math.max(35, Math.min(72, r)) };
    wadah.current?.style.setProperty("--putar-z", `${putar.current.z}deg`);
    wadah.current?.style.setProperty("--putar-x", `${putar.current.r}deg`);
  };
  const cabangX = (jenis: "lab" | "data") => letakX(1) + (lab && data ? (jenis === "lab" ? -JARAK / 2 : JARAK / 2) : 0);
  return (
    <div
      ref={wadah} className={lab || data ? "alur-3d bercabang" : "alur-3d"} aria-hidden="true"
      onPointerDown={(e) => { if (e.button) return; awal.current = { x: e.clientX, y: e.clientY, ...putar.current }; }}
      onPointerMove={(e) => { const a = awal.current; if (!a) return; if (Math.abs(e.clientX - a.x) > 6) e.currentTarget.setPointerCapture(e.pointerId); atur(a.z + (e.clientX - a.x) * 0.35, a.r - (e.clientY - a.y) * 0.2); }}
      onPointerUp={() => { awal.current = null; }} onPointerCancel={() => { awal.current = null; }}
    >
      <div className="dunia">
        <div className="lantai" />
        <Balok x={0} y={0} p={JARAK * 3} l={9} t={4} jenis="jalur" />
        {petak > 0 && <Balok x={letakX(0) + (petak * JARAK) / 2} y={0} p={petak * JARAK} l={9} t={5} jenis="jalur lewat" />}
        {(["lab", "data"] as const).map((j) => (j === "lab" ? lab : data) && (
          <div key={j} className="cabang">
            <Balok x={(cabangX(j) + letakX(1)) / 2} y={DEPAN / 2} p={9 + Math.abs(cabangX(j) - letakX(1))} l={DEPAN} t={3} jenis="jalur cabang" />
            <Balok x={cabangX(j)} y={DEPAN} p={SISI - 8} l={SISI - 8} t={cabang === j ? 22 : 12} jenis={cabang === j ? "kini" : "lewat"}><Ikon nama={j === "lab" ? "lab" : "jeda"} ukuran={30} /></Balok>
          </div>
        ))}
        {PETAK.map((k, i) => (
          <Balok key={k.nama} x={letakX(i)} y={0} p={SISI} l={SISI} t={i === petak && !cabang ? 26 : 14} jenis={i === petak && !cabang ? (i === 3 ? "kini tuntas" : "kini") : i < petak || (i === petak && cabang) ? "lewat" : ""}><Ikon nama={k.ikon} ukuran={34} /></Balok>
        ))}
        <div className="naskah" style={{ transform: `translate3d(${x}px, ${y}px, 62px)` }}>
          <div className="lompat" key={tahap}><div className="lembaran"><i /><i /><i /></div></div>
        </div>
      </div>
    </div>
  );
}

/** Menjalankan satu putaran alur, lalu berhenti. Setiap tahap bisa diketuk untuk membaca penjelasannya. */
export function CeritaAlur({ ringkas }: { ringkas?: boolean }) {
  const [ke, setKe] = useState(0), [jalan, setJalan] = useState(false);
  useEffect(() => { if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setJalan(true); }, []);
  useEffect(() => {
    if (!jalan) return;
    const t = setTimeout(() => { if (ke < CERITA.length - 1) setKe(ke + 1); else setJalan(false); }, 2600);
    return () => clearTimeout(t);
  }, [jalan, ke]);
  const c = CERITA[ke]!;
  return (
    <div className={ringkas ? "cerita ringkas" : "cerita"}>
      <Alur3D tahap={c.tahap} pernah={["uji_laboratorium", "menunggu_data"]} />
      {ringkas ? <p className="kecil keterangan-alur"><strong>{c.nama}.</strong> {c.teks}</p> : (
        <>
          <ol className="titian">
            {CERITA.map((x, i) => <li key={x.tahap}><button type="button" aria-current={i === ke ? "step" : undefined} onClick={() => { setJalan(false); setKe(i); }}><Ikon nama={x.ikon} ukuran={20} /><span>{x.nama}</span></button></li>)}
          </ol>
          <p className="keterangan-alur">{c.teks}</p>
          <div><button type="button" className="tombol polos" onClick={() => { setKe(0); setJalan(!jalan); }}>{jalan ? "Hentikan" : "Putar dari awal"}</button></div>
        </>
      )}
    </div>
  );
}
