import { alasanTertutup } from "@/lib/layanan/dokumen";
import { JENIS_DOKUMEN } from "@/lib/status";
import { waktuLokal } from "@/lib/waktu";
import type { dokumen } from "@/lib/generated/prisma/client";
import { TombolKirim } from "./form-dialog";

/** Daftar yang sama untuk pegawai dan importir. Server yang menentukan isinya. */
export function DaftarDokumen({ dokumen, id, bisaTarik, internal }: { dokumen: dokumen[]; id: string; bisaTarik: (d: dokumen) => boolean; internal?: boolean }) {
  return (
    <ul className="polosan">
      {dokumen.map((d) => (
        <li key={d.id}>
          {alasanTertutup(d, { id }) ? <span>{d.nama_berkas}</span> : <a href={`/api/dokumen/${d.id}`}>{d.nama_berkas}</a>}
          <div className="redup kecil">{JENIS_DOKUMEN[d.jenis]}, {Math.max(1, Math.round(d.ukuran / 1024)).toLocaleString("id-ID")} KB, {waktuLokal(d.diunggah_pada)}</div>
          {d.status_pindai !== "bersih" && <div className="kecil">{d.status_pindai === "terinfeksi" ? <span className="tanda lewat">Mengandung virus, tidak bisa dibuka</span> : "Sedang dipindai antivirus"}</div>}
          {internal && !d.dicatat_di_nadine && <div className="kecil"><span className="tanda mendekati">Belum dicatat di Nadine</span></div>}
          {bisaTarik(d) && <TombolKirim alamat={`/api/dokumen/${d.id}/batalkan`} nama="Tarik dokumen" untuk={d.nama_berkas} berhasil="Dokumen ditarik." yakin="Tarik dokumen ini? Catatannya tetap tersimpan." />}
        </li>
      ))}
    </ul>
  );
}
