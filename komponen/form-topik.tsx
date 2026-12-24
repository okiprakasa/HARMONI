"use client";
import { FormDialog, TombolKirim } from "./form-dialog";
import { Bungkus, Isian, sifat } from "./isian";
import type { GalatKirim } from "./kirim";

type Topik = { id: string; nama: string; keterangan: string | null; dibagikan: boolean; selesai: boolean };
const FormTopik = ({ galat, awal }: { galat: GalatKirim | null; awal?: Topik }) => (
  <>
    <Isian nama="nama" label="Nama topik" defaultValue={awal?.nama} maxLength={80} autoComplete="off" galat={galat} bantu="Pakai nama yang sama dengan tagnya di Nadine, supaya tempelan berikutnya masuk ke sini." />
    <Bungkus nama="keterangan" label="Keterangan (boleh kosong)" galat={galat}><textarea {...sifat("keterangan", galat)} rows={3} maxLength={500} defaultValue={awal?.keterangan ?? ""} /></Bungkus>
  </>
);
export const BuatTopik = () => <FormDialog alamat="/api/topik" tombol="Buat topik kosong" judul="Buat topik" simpan="Buat topik" berhasil="Topik dibuat." anak={(g) => <FormTopik galat={g} />} />;

export const TambahTindak = ({ id, naskah }: { id: string; naskah: { id: string; nama: string }[] }) => (
  <FormDialog alamat={`/api/topik/${id}/tindak`} tombol="Tambah tindak lanjut" judul="Tambah tindak lanjut" simpan="Simpan tindak lanjut" berhasil="Tindak lanjut tercatat." anak={(g) => (
    <>
      <Bungkus nama="isi" label="Yang harus dikerjakan" galat={g}><textarea {...sifat("isi", g)} rows={3} maxLength={600} /></Bungkus>
      <Isian nama="pelaku" label="Pelaku (boleh kosong)" maxLength={150} autoComplete="off" galat={g} />
      <Isian nama="tenggat" label="Tenggat (boleh kosong)" type="date" galat={g} />
      {naskah.length > 0 && <Bungkus nama="naskah_id" label="Dari naskah" galat={g}><select {...sifat("naskah_id", g)}><option value="">Tidak dari naskah tertentu</option>{naskah.map((n) => <option key={n.id} value={n.id}>{n.nama}</option>)}</select></Bungkus>}
    </>
  )} />
);

/** Pengaturan yang jarang dipakai dilipat, supaya layarnya tetap untuk membaca naskah. */
export const AturTopik = ({ topik: t }: { topik: Topik }) => (
  <details className="tanya"><summary>Atur topik</summary>
    <div className="jawab baris">
      <FormDialog alamat={`/api/topik/${t.id}/ubah`} tombol="Ubah nama" judul="Ubah topik" simpan="Simpan topik" berhasil="Topik diperbarui." anak={(g) => <FormTopik galat={g} awal={t} />} />
      <TombolKirim gaya="tombol" alamat={`/api/topik/${t.id}/bagikan`} isi={{ dibagikan: !t.dibagikan }} nama={t.dibagikan ? "Berhenti membagikan" : "Bagikan ke Klasbar"} berhasil={t.dibagikan ? "Topik kembali hanya untuk Anda." : "Topik dibagikan ke Klasbar."} yakin={t.dibagikan ? undefined : "Semua pelaksana dan Kasi Klasbar bisa membaca nomor, hal, dan tindak lanjut di topik ini. Yang bisa mengubahnya tetap Anda."} />
      <TombolKirim gaya="tombol" alamat={`/api/topik/${t.id}/keadaan`} isi={{ selesai: !t.selesai }} nama={t.selesai ? "Buka lagi topik" : "Tutup topik"} berhasil={t.selesai ? "Topik dibuka lagi." : "Topik ditutup."} />
      <TombolKirim gaya="tombol bahaya" alamat={`/api/topik/${t.id}/tarik`} nama="Hapus topik" berhasil="Topik dihapus." lanjut="/topik" yakin="Topik ini hilang dari daftar beserta tindak lanjutnya. Naskah aslinya di Nadine tidak berubah." />
    </div>
  </details>
);
