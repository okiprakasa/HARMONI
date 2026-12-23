import { NAMA_KEADAAN, type Keadaan } from "@/lib/pustaka/aturan";
import type { Hitungan } from "@/lib/layanan/permohonan";
import { tglPanjang, tglPendek } from "@/lib/waktu";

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

export function TandaTiket({ t }: { t: { status: "menunggu" | "dijawab" | "selesai"; batas: string; lewat: boolean; lanjutan: boolean } }) {
  if (t.status === "selesai") return <span className="tanda biasa">Selesai</span>;
  if (t.status === "dijawab") return <span className="tanda selesai">Sudah dijawab</span>;
  if (t.lewat) return <span className="tanda lewat">Lewat target</span>;
  if (t.lanjutan) return <span className="tanda mendekati">Pertanyaan lanjutan</span>;
  return <span className="tanda biasa">Target {tglPendek(t.batas)}</span>;
}

const WARNA: Record<Keadaan, string> = { belum: "biasa", tanpa_tanggal: "mendekati", berlaku: "selesai", kedaluwarsa: "mendekati", diganti: "lewat", tinjau: "lewat" };
export const TandaKajian = ({ keadaan }: { keadaan: Keadaan }) => <span className={`tanda ${WARNA[keadaan]}`}>{NAMA_KEADAAN[keadaan]}</span>;
