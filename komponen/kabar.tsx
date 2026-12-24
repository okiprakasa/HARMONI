"use client";
import { Cap3D } from "./amplop-3d";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

type Isi = { teks: string; cap?: boolean; aksi?: { nama: string; kerjakan: () => void } };
const Konteks = createContext<(k: Isi) => void>(() => {});
export const useKabar = () => useContext(Konteks);

export function PenyediaKabar({ children }: { children: ReactNode }) {
  const [isi, setIsi] = useState<Isi | null>(null);
  useEffect(() => {
    if (!isi) return;
    const t = setTimeout(() => setIsi(null), isi.aksi ? 12_000 : 6_000);
    return () => clearTimeout(t);
  }, [isi]);
  const kabar = useCallback((k: Isi) => setIsi(k), []);
  return (
    <Konteks value={kabar}>
      {children}
      <div role="status" aria-live="polite">
        {isi && (
          <div className={isi.cap ? "kabar bercap" : "kabar"}>
            {isi.cap && <Cap3D />}
            <span>{isi.teks}</span>
            {isi.aksi && <button type="button" onClick={() => { isi.aksi!.kerjakan(); setIsi(null); }}>{isi.aksi.nama}</button>}
            <button type="button" onClick={() => setIsi(null)}>Tutup</button>
          </div>
        )}
      </div>
    </Konteks>
  );
}
