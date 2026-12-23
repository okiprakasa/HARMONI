import { tglPendek } from "@/lib/waktu";
import type { ReactNode } from "react";
import type { Titik } from "@/lib/jejak";

/** Dipakai sama persis di lacak publik, PTSP, dan internal. Hanya kedalamannya yang berbeda. */
export function GarisJejak({ titik }: { titik: (Titik & { aksi?: ReactNode })[] }) {
  return (
    <ol className="jejak" aria-label="Garis jejak permohonan">
      {titik.map((t, i) => {
        const sekarang = i === titik.length - 1;
        return (
          <li key={`${i}-${t.judul}`} className={sekarang ? "sekarang" : undefined} aria-current={sekarang ? "step" : undefined}>
            <time dateTime={t.tanggal}>{tglPendek(t.tanggal)}</time>
            <span className="titik" aria-hidden="true" />
            <div className="isi">
              {sekarang && <span className="posisi">Posisi sekarang</span>}
              <span className="judul">{t.judul}</span>
              {t.keterangan && <span>{t.keterangan}</span>}
              {t.pelaku && <span className="redup kecil">{t.pelaku}</span>}
              {t.catatan && <span className="catatan">{t.catatan}</span>}
              {t.aksi && <div>{t.aksi}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
