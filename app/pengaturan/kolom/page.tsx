import type { Metadata } from "next";
import { FormPengaturan } from "@/komponen/form-admin";
import { RiwayatPengaturan } from "@/komponen/riwayat-pengaturan";
import { ambilPengaturan, KOLOM, type Kolom, type KolomTampil, type Pihak } from "@/lib/pengaturan";
import { wajibPeran } from "@/lib/sesi";
import { hariIni } from "@/lib/waktu";
export const metadata: Metadata = { title: "Kolom yang tampil" };
const PIHAK: [Pihak, string][] = [["ptsp", "PTSP"], ["importir", "Importir"], ["publik", "Publik"]];
export default async function KolomTampilHalaman() {
  await wajibPeran("admin");
  const a = await ambilPengaturan("kolom_tampil");
  return (
    <div className="tumpuk" style={{ maxWidth: 800 }}>
      <div className="rapat"><h1>Kolom yang tampil</h1><p>Tahap, tanggal tahap, dan keterangan selalu tampil untuk semua pihak. Importir selalu bisa membuka unggahannya sendiri. Baris dokumen mengatur unduhan PKSI.</p></div>
      <FormPengaturan kunci="kolom_tampil" hariIni={hariIni()}>
        <table className="utuh">
          <thead><tr><th>Data</th>{PIHAK.map(([k, n]) => <th key={k}>{n}</th>)}</tr></thead>
          <tbody>
            {(Object.entries(KOLOM) as [Kolom, string][]).map(([k, nama]) => (
              <tr key={k}><td>{nama}</td>{PIHAK.map(([p, n]) => <td key={p}>{(k === "catatan" && p !== "ptsp") || (k === "dokumen" && p === "publik") ? <><input type="checkbox" name={`${p}.${k}`} hidden /><span className="redup kecil">Tertutup</span></> : <label className="pilih"><input type="checkbox" name={`${p}.${k}`} defaultChecked={a[p][k]} /><span className="sr">{nama} untuk {n}</span></label>}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </FormPengaturan>
      <RiwayatPengaturan kunci="kolom_tampil" tulis={(n: KolomTampil) => PIHAK.map(([p, nama]) => `${nama}: ${(Object.keys(KOLOM) as Kolom[]).filter((k) => n[p][k]).map((k) => KOLOM[k][0]!.toLowerCase() + KOLOM[k].slice(1)).join(", ") || "hanya tahap"}`).join(". ")} />
    </div>
  );
}
