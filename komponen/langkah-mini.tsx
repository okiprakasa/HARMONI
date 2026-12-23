import type { Hitungan } from "@/lib/layanan/permohonan";
import { LETAK, PETAK } from "@/lib/panduan";
import { STATUS, type Status } from "@/lib/status";
import { Ikon } from "./ikon";

/** Empat ruas tahap. Tulisannya menyebut tahap ke berapa, jadi tidak bergantung pada warna. */
export function LangkahMini({ status }: { status: Status }) {
  const { petak, cabang } = LETAK[STATUS[status].tahap];
  return (
    <div className="langkah-mini">
      <span className="ruas" aria-hidden="true">{PETAK.map((p, i) => <i key={p.nama} className={i < petak ? "lewat" : i === petak ? (cabang ? "kini jeda" : "kini") : ""} />)}</span>
      <span>Tahap {petak + 1} dari {PETAK.length}. {STATUS[status].nama}</span>
    </div>
  );
}

/** Sisa hari kerja sebagai lingkaran. Kalimat lengkapnya selalu ada di sebelahnya. */
export function Cincin({ h, ukuran = 52 }: { h: Hitungan; ukuran?: number }) {
  const lewat = h.sisa !== null && h.sisa < 0, bagian = h.sisa === null ? 1 : lewat ? 1 : Math.min(1, h.sisa / h.jatah), k = 2 * Math.PI * 21;
  const jenis = h.dataLewat || lewat ? "lewat" : h.berhenti ? "berhenti" : h.tanda;
  return (
    <span className={`cincin ${jenis}`} style={{ width: ukuran, height: ukuran }} aria-hidden="true">
      <svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="21" /><circle className="isi-cincin" cx="25" cy="25" r="21" strokeDasharray={k} strokeDashoffset={k * (1 - bagian)} style={{ "--k": k } as React.CSSProperties} /></svg>
      {h.berhenti ? <Ikon nama={h.berhenti === "uji_lab" ? "lab" : "jeda"} ukuran={22} /> : <b>{Math.abs(h.sisa ?? 0)}</b>}
    </span>
  );
}
