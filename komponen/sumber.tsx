import { JENIS_RUJUKAN, type JenisRujukan } from "@/lib/layanan/sumber";
import { rapiPos } from "@/lib/pustaka/aturan";
import { bolehMenulis } from "@/lib/layanan/kajian";
import type { PenggunaSesi } from "@/lib/sesi";
import { tglPanjang } from "@/lib/waktu";
import { FormCatatan, FormRujukan } from "./aksi-pustaka";
import { TombolKirim } from "./form-dialog";

type R = { id: string; jenis: string; judul: string; penulis: string; tahun: number | null; nomor: string | null; tautan: string | null; diakses: string | null; ringkasan: string; pos: string | null; dibuat_oleh: string };
export function ButirRujukan({ r, p, lepas, hariIni }: { r: R; p: PenggunaSesi; lepas?: string; hariIni: string }) {
  return (
    <li id={`r-${r.id}`} className="rapat">
      <div><strong>{r.judul}</strong><div className="redup kecil">{[JENIS_RUJUKAN[r.jenis as JenisRujukan], r.penulis, r.tahun, r.nomor, r.pos && `pos ${rapiPos(r.pos)}`].filter(Boolean).join(", ")}</div></div>
      <p className="tulisan">{r.ringkasan}</p>
      {r.tautan && <p className="kecil"><a href={r.tautan} target="_blank" rel="noopener noreferrer nofollow">Buka sumbernya</a> <span className="redup">Diakses {tglPanjang(r.diakses!)}.</span></p>}
      <div className="baris">
        {lepas ? <TombolKirim alamat={`/api/pustaka/${lepas}/rujukan`} isi={{ rujukan_id: r.id, pasang: false }} nama="Lepas dari lembar ini" untuk={r.judul} berhasil="Rujukan dilepas dari lembar ini." />
          : bolehMenulis(p) && <><FormRujukan awal={r} jenis={Object.entries(JENIS_RUJUKAN)} hariIni={hariIni} />{(p.peran === "kasi" || r.dibuat_oleh === p.id) && <TombolKirim alamat={`/api/pustaka/rujukan/${r.id}`} cara="DELETE" nama="Tarik" untuk={r.judul} berhasil="Rujukan ditarik." yakin="Tarik rujukan ini? Rujukan tidak tampil lagi di semua lembar." />}</>}
      </div>
    </li>
  );
}
type C = { id: string; judul: string; isi: string; pos: string | null; penulis: string; penulis_id: string };
export function ButirCatatan({ c, p }: { c: C; p: PenggunaSesi }) {
  return (
    <li id={`c-${c.id}`} className="rapat">
      <div><strong>{c.judul}</strong><div className="redup kecil">{c.penulis}{c.pos ? `, pos ${rapiPos(c.pos)}` : ""}</div></div>
      <p className="tulisan">{c.isi}</p>
      {bolehMenulis(p) && <div className="baris">{c.penulis_id === p.id && <FormCatatan awal={c} />}{(c.penulis_id === p.id || p.peran === "kasi") && <TombolKirim alamat={`/api/pustaka/catatan/${c.id}`} cara="DELETE" nama="Tarik" untuk={c.judul} berhasil="Catatan ditarik." yakin="Tarik catatan ini?" />}</div>}
    </li>
  );
}
