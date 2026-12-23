import { rapiPos } from "@/lib/pustaka/aturan";
import { isiRingkasan, sidikRingkasan } from "@/lib/layanan/ringkasan";
import { CabutRingkasan, KembalikanRingkasan } from "./aksi-pustaka";
import { TombolKirim } from "./form-dialog";

type R = { jenis_barang: string; pos: string; alasan: string; usulan: unknown; status: "draf" | "menunggu" | "tayang"; alasan_kembali: string | null };
/** Isi yang dibaca Kasi sama persis dengan yang akan tampil ke PTSP. */
export function PutusanRingkasan({ id, r, penyetuju }: { id: string; r: R; penyetuju: boolean }) {
  const u = isiRingkasan(r), menunggu = !r.alasan_kembali && (r.status === "menunggu" || Boolean(r.usulan));
  return (
    <div className="rapat">
      <p className="kecil">{r.alasan_kembali ? <span className="tanda lewat">{r.status === "tayang" ? "Perubahan dikembalikan" : "Tidak tampil untuk PTSP"}</span> : menunggu ? <span className="tanda mendekati">Menunggu persetujuan Kasi</span> : <span className="tanda selesai">Tampil untuk PTSP</span>}</p>
      {r.alasan_kembali && <p className="kecil">Alasan: {r.alasan_kembali}</p>}
      <h3>{u.jenis_barang}</h3><p>Pos {rapiPos(u.pos)}</p><p style={{ whiteSpace: "pre-line" }}>{u.alasan}</p>
      {Boolean(r.usulan) && <details className="tanya"><summary>Isi yang sedang tampil</summary><div className="jawab"><p>{r.jenis_barang}, pos {rapiPos(r.pos)}</p><p>{r.alasan}</p></div></details>}
      {penyetuju && menunggu && <div className="baris"><TombolKirim gaya="tombol" alamat={`/api/pustaka/${id}/putuskan-ringkasan`} isi={{ setuju: true, sidik: sidikRingkasan(u) }} nama="Setujui untuk PTSP" untuk={u.jenis_barang} berhasil="Ringkasan sudah tampil untuk PTSP." /><KembalikanRingkasan id={id} untuk={u.jenis_barang} /></div>}
      {penyetuju && !menunggu && r.status === "tayang" && <div><CabutRingkasan id={id} /></div>}
    </div>
  );
}
