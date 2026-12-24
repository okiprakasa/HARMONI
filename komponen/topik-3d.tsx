import type { CSSProperties } from "react";
import { JENIS_NASKAH } from "@/lib/pustaka/topik";

const gaya = (o: Record<string, string | number>) => o as CSSProperties;
/** Map naskah dari CSS. Tebalnya mengikuti jumlah naskah, yang selalu tertulis juga di sebelahnya. */
export const Map3D = ({ jumlah, selesai }: { jumlah: number; selesai?: boolean }) => (
  <span className={selesai ? "map-3d selesai" : "map-3d"} aria-hidden="true" style={gaya({ "--tebal": `${4 + Math.min(jumlah, 60) * 0.3}px` })}>
    <span className="map">
      <i className="map-belakang" />
      {Array.from({ length: Math.min(5, Math.ceil(jumlah / 3)) }, (_, i, d = Math.min(5, Math.ceil(jumlah / 3))) => <i key={i} className="map-kertas" style={gaya({ "--i": i, "--bagi": (i + 1) / (d + 1) })} />)}
      <i className="map-depan" />
    </span>
  </span>
);

const URUTAN = Object.keys(JENIS_NASKAH);
/** Laci arsip: lembar terbaru paling depan. Lembar di depan yang dipilih rebah, seperti membuka laci kartu. Penggesernya ada di luar gambar ini. */
export function Laci3D({ jenis, pilih, ubah }: { jenis: string[]; pilih: number; ubah: (i: number) => void }) {
  const jarak = Math.min(18, 210 / Math.max(jenis.length, 1));
  return (
    <div className="laci-3d" aria-hidden="true">
      <div className="laci" style={gaya({ "--dalam": `${Math.round(jarak * jenis.length + 14)}px` })}>
        <i className="laci-alas" /><i className="laci-belakang" /><i className="laci-kiri" />
        {jenis.map((j, i) => (
          <i key={i} className={`laci-lembar${i === pilih ? " dipilih" : i < pilih ? " rebah" : ""}`} onClick={() => ubah(i)} style={gaya({ "--z": `${-Math.round(i * jarak + 8)}px`, "--tab": URUTAN.indexOf(j), zIndex: jenis.length - i })}><b /></i>
        ))}
        <i className="laci-kanan" style={{ zIndex: jenis.length + 1 }} /><i className="laci-depan" style={{ zIndex: jenis.length + 2 }}><b /></i>
      </div>
    </div>
  );
}
