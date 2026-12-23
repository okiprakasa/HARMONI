import type { Hitungan } from "@/lib/layanan/permohonan";
import { tglPanjang } from "@/lib/waktu";

export function Tanda({ h, selesai }: { h: Hitungan; selesai?: boolean }) {
  if (selesai) return <span className="tanda selesai">Selesai</span>;
  if (h.dataLewat) return <span className="tanda lewat">Batas data pemohon lewat</span>;
  if (h.tanda === "lewat") return <span className="tanda lewat">Lewat batas {-h.sisa!} hari kerja</span>;
  if (h.tanda === "mendekati") return <span className="tanda mendekati">{h.sisa === 0 ? "Batas hari ini" : `Sisa ${h.sisa} hari kerja`}</span>;
  if (h.berhenti) return <span className="tanda biasa">{h.berhenti === "uji_lab" ? "Berhenti, uji lab" : "Berhenti, menunggu data"}</span>;
  return <span className="tanda biasa">Sisa {h.sisa} hari kerja</span>;
}
export const kalimatBatas = (h: Hitungan) =>
  h.batasData ? `Batas pemohon ${tglPanjang(h.batasData)}` : h.batas ? `Batas ${tglPanjang(h.batas)}` : "Hitungan berhenti sementara";
