import { alasanTertutup } from "@/lib/layanan/dokumen";
import { JENIS_ARSIP, JENIS_DOKUMEN, KEPUTUSAN } from "@/lib/status";
import { waktuLokal } from "@/lib/waktu";
import type { dokumen } from "@/lib/generated/prisma/client";
import { UbahJenis } from "./aksi-pustaka";
import { TombolKirim } from "./form-dialog";

type Dok = Omit<dokumen, "teks">;
/** Daftar yang sama untuk pegawai dan importir. Server yang menentukan isinya. */
export function DaftarDokumen({ dokumen, id, bisaTarik, internal, bacaUlang, bisaBuka }: { dokumen: Dok[]; id: string; bisaTarik: (d: Dok) => boolean; internal?: boolean; bacaUlang?: string; bisaBuka?: (d: Dok) => boolean }) {
  return (
    <ul className="polosan">
      {dokumen.map((d) => (
        <li key={d.id}>
          {alasanTertutup(d, { id }) ? <span>{d.nama_berkas}</span> : <a href={`/api/dokumen/${d.id}`}>{d.nama_berkas}</a>}
          <div className="redup kecil">{JENIS_DOKUMEN[d.jenis] ?? JENIS_ARSIP[d.jenis]}, {Math.max(1, Math.round(d.ukuran / 1024)).toLocaleString("id-ID")} KB, {waktuLokal(d.diunggah_pada)}</div>
          {d.status_pindai !== "bersih" && <div className="kecil">{d.status_pindai === "terinfeksi" ? <span className="tanda lewat">Mengandung virus, tidak bisa dibuka</span> : "Sedang dipindai antivirus"}</div>}
          {internal && !d.dicatat_di_nadine && <div className="kecil"><span className="tanda mendekati">Belum dicatat di Nadine</span></div>}
          {internal && d.status_pindai === "bersih" && ({ menunggu: <div className="kecil">Sedang dibaca</div>, gagal: <div className="kecil"><span className="tanda lewat">Isinya tidak terbaca</span></div>, terbaca: d.lewat_ocr && <div className="kecil"><span className="tanda mendekati">Dibaca dari hasil pindai</span></div>, tidak_perlu: null }[d.status_baca])}
          {internal && d.permohonan_id && KEPUTUSAN[d.jenis] && !d.dibuka_pada && <div className="kecil"><span className="tanda mendekati">Belum terlihat pemohon</span></div>}
          {bisaBuka?.(d) && <TombolKirim alamat={`/api/dokumen/${d.id}/buka`} nama="Buka untuk pemohon" untuk={d.nama_berkas} berhasil="Berkas sekarang bisa dibuka pemohon." yakin="Pastikan ini berkas final yang sudah ditandatangani. Setelah dibuka, pemohon bisa mengunduhnya." />}
          {bacaUlang && d.status_pindai === "bersih" && d.status_baca !== "menunggu" && <TombolKirim alamat={`/api/pustaka/${bacaUlang}/baca-ulang`} isi={{ dokumen_id: d.id }} nama={d.status_baca === "tidak_perlu" ? "Baca isinya" : "Baca ulang"} untuk={d.nama_berkas} berhasil="Berkas akan dibaca sebentar lagi." />}
          {bacaUlang && !d.permohonan_id && <UbahJenis id={bacaUlang} dokumen_id={d.id} kini={d.jenis} untuk={d.nama_berkas} />}
          {bisaTarik(d) && <TombolKirim alamat={`/api/dokumen/${d.id}/batalkan`} nama="Tarik dokumen" untuk={d.nama_berkas} berhasil="Dokumen ditarik." yakin="Tarik dokumen ini? Catatannya tetap tersimpan." />}
        </li>
      ))}
    </ul>
  );
}
