import type { TampilLuar } from "@/lib/layanan/tampil";
import { tglPanjang } from "@/lib/waktu";

/** Hanya menampilkan kolom yang memang dikirim server. */
export function RincianLuar({ d }: { d: TampilLuar }) {
  const baris: [string, string | null | undefined][] = [
    ["Perusahaan", d.perusahaan], ["Barang", d.barang], ["Nomor PKSI", d.nomor_pksi],
    ["Tanggal PKSI", d.tanggal_pksi && tglPanjang(d.tanggal_pksi)], ["Pos tarif penetapan", d.pos_tarif], ["Analis", d.analis],
    ["Hari kerja", d.hitungan && `${d.hitungan.hari} hari kerja${d.hitungan.batas ? `, batas ${tglPanjang(d.hitungan.batas)}` : ""}${d.hitungan.lewat ? " (lewat batas)" : ""}`],
  ];
  const ada = baris.filter(([, v]) => v);
  if (!ada.length) return null;
  return <dl className="data" style={{ marginTop: 20 }}>{ada.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
