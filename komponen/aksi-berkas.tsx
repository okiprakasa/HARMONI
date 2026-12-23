"use client";
import { useState } from "react";
import { Dialog } from "./dialog";
import { FormDialog } from "./form-dialog";
import { Bungkus, Galat, Isian, sifat } from "./isian";
import { KartuKode } from "./kartu-kode";
import { useKirim } from "./kirim";

type KodeBaru = { id_nadine: string; kode: string; terkirim?: boolean };
export function BuatKode({ id }: { id: string }) {
  const [buka, setBuka] = useState(false);
  const { sibuk, galat, jalankan } = useKirim();
  const [kode, setKode] = useState<KodeBaru | null>(null);
  if (kode) return <div className="lembar"><KartuKode {...kode} /></div>;
  return (
    <>
      <div><button type="button" className="tombol" onClick={() => setBuka(true)}>Buat kode verifikasi baru</button></div>
      <Dialog buka={buka} tutup={() => setBuka(false)} judul="Buat kode verifikasi baru">
        <div className="tumpuk">
          <h2>Buat kode verifikasi baru</h2>
          <p>Kode lama langsung tidak berlaku. Pastikan yang meminta adalah pemohon atau kuasanya. Kode baru juga dikirim ke email pemohon bila alamatnya tercatat.</p>
          <Galat galat={galat} />
          <div className="baris">
            <button type="button" className="tombol utama" disabled={sibuk} onClick={async () => { const h = await jalankan<KodeBaru>(`/api/permohonan/${id}/kode`, {}); if (h) { setBuka(false); setKode(h); } }}>Buat kode baru</button>
            <button type="button" className="tombol" onClick={() => setBuka(false)}>Tidak jadi</button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

export function Bagikan({ id, pelaksana, kini, untuk }: { id: string; untuk?: string; pelaksana: { id: string; nama: string; aktif: number }[]; kini: string | null }) {
  return (
    <FormDialog
      alamat={`/api/permohonan/${id}/bagikan`} tombol={kini ? "Ganti pelaksana" : "Bagikan berkas"} judul="Bagikan berkas" simpan="Simpan pelaksana" berhasil="Berkas sudah dibagikan."
      gaya={kini ? "tombol polos" : "tombol"} untuk={untuk}
      anak={(g) => (
        <Bungkus nama="pelaksana_id" label="Pelaksana" galat={g} bantu="Angka menunjukkan berkas yang sedang dikerjakan.">
          <select {...sifat("pelaksana_id", g, true)} defaultValue={kini ?? ""}>
            <option value="">Pilih pelaksana</option>
            {pelaksana.map((p) => <option key={p.id} value={p.id}>{p.nama} ({p.aktif})</option>)}
          </select>
        </Bungkus>
      )}
    />
  );
}

export function PindahSeksi({ id, seksi }: { id: string; seksi: string[] }) {
  return (
    <FormDialog
      alamat={`/api/permohonan/${id}/seksi`} tombol="Pindahkan ke seksi lain" judul="Pindahkan ke seksi lain" simpan="Pindahkan berkas" berhasil="Berkas dipindahkan ke seksi lain." gaya="tombol polos" lanjut="/berkas"
      anak={(g) => (
        <>
          <p>Kasi seksi tujuan menerima berkas ini dan membagikannya sendiri. Setelah dipindahkan, berkas tidak ada lagi di daftar seksi Anda.</p>
          <Bungkus nama="seksi" label="Seksi tujuan" galat={g}><select {...sifat("seksi", g)} defaultValue=""><option value="">Pilih seksi</option>{seksi.map((x) => <option key={x}>{x}</option>)}</select></Bungkus>
          <Bungkus nama="alasan" label="Alasan" galat={g}><textarea {...sifat("alasan", g)} rows={3} /></Bungkus>
        </>
      )}
    />
  );
}

export function CatatContoh({ id, awal, hariIni }: { id: string; hariIni: string; awal: { tanggal_terima?: string; jumlah?: string; contoh_diminta: boolean; tanggal_diambil?: string | null } }) {
  return (
    <FormDialog
      alamat={`/api/permohonan/${id}/contoh`} tombol={awal.tanggal_terima ? "Perbarui barang contoh" : "Catat barang contoh"} judul="Barang contoh" simpan="Simpan barang contoh" berhasil="Barang contoh tersimpan."
      anak={(g) => (
        <>
          <Isian nama="tanggal_terima" type="date" max={hariIni} label="Tanggal terima" defaultValue={awal.tanggal_terima ?? hariIni} galat={g} />
          <Isian nama="jumlah" label="Jumlah" defaultValue={awal.jumlah} placeholder="Misalnya 2 kemasan" galat={g} />
          <label className="pilih"><input type="checkbox" name="contoh_diminta" defaultChecked={awal.contoh_diminta} />Diminta kembali oleh pemohon</label>
          <Isian nama="tanggal_diambil" type="date" max={hariIni} label="Tanggal diambil pemohon (boleh kosong)" defaultValue={awal.tanggal_diambil ?? ""} galat={g} />
        </>
      )}
    />
  );
}

export function TambahRujukan({ id }: { id: string }) {
  return (
    <FormDialog
      alamat={`/api/permohonan/${id}/rujukan`} tombol="Tambah ID Nadine lain" judul="ID Nadine naskah lain" simpan="Simpan ID Nadine" berhasil="ID Nadine tersimpan." gaya="tombol polos"
      anak={(g) => (
        <>
          <Isian nama="id_nadine" label="ID Nadine" inputMode="numeric" galat={g} />
          <Isian nama="keterangan" label="Naskah" placeholder="Misalnya ND uji lab" galat={g} />
        </>
      )}
    />
  );
}

export function UnggahDokumen({ id, jenis, maks, utama, nama = "Unggah dokumen", untuk }: { id: string; jenis?: [string, string][]; maks: number; utama?: boolean; nama?: string; untuk?: string }) {
  return (
    <FormDialog
      berkas alamat={`/api/permohonan/${id}/dokumen`} tombol={nama} judul={nama} simpan={nama} untuk={untuk} gaya={utama ? "tombol utama" : "tombol"} berhasil="Dokumen terunggah dan sedang dipindai antivirus."
      anak={(g) => (
        <>
          {jenis && (jenis.length > 1 ? <Bungkus nama="jenis" label="Jenis dokumen" galat={g}><select {...sifat("jenis", g)}>{jenis.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Bungkus> : <input type="hidden" name="jenis" value={jenis[0]![0]} />)}
          <Isian nama="berkas" type="file" multiple label="Berkas" accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png" galat={g} bantu={`Bisa memilih beberapa sekaligus. PDF, DOCX, XLSX, JPG, atau PNG, paling besar ${maks} MB per berkas.`} />
        </>
      )}
    />
  );
}

export function PerbaikiNomor({ id, riwayat_id, nomor, pksi }: { id: string; riwayat_id: string; nomor: string; pksi?: { tanggal: string; pos: string; hariIni: string } }) {
  const nama = pksi ? "Perbaiki data PKSI" : "Perbaiki nomor";
  return (
    <FormDialog
      alamat={`/api/permohonan/${id}/nomor`} cara="PUT" tetap={{ riwayat_id }} tombol={nama} untuk={nomor} judul={nama} simpan={pksi ? "Simpan data PKSI" : "Simpan nomor"} berhasil={pksi ? "Data PKSI diperbaiki." : "Nomor diperbaiki."} gaya="tombol polos"
      anak={(g) => (
        <>
          <Isian nama="nomor" label={pksi ? "Nomor PKSI" : "Nomor yang benar"} defaultValue={nomor} autoComplete="off" galat={g} bantu="Isi lama tetap tercatat di log audit. Pemohon tidak dikabari." />
          {pksi && <><Isian nama="tanggal" type="date" max={pksi.hariIni} label="Tanggal PKSI" defaultValue={pksi.tanggal} galat={g} /><Isian nama="pos_tetap" label="Pos tarif penetapan" inputMode="numeric" defaultValue={pksi.pos} autoComplete="off" galat={g} /></>}
        </>
      )}
    />
  );
}

export function CatatHardcopy({ id, hariIni, awal }: { id: string; hariIni: string; awal: string | null }) {
  return (
    <FormDialog
      alamat={`/api/permohonan/${id}/hardcopy`} tombol={awal ? "Ubah tanggal hardcopy" : "Catat hardcopy"} judul="Hardcopy permohonan" simpan="Simpan tanggal hardcopy" berhasil="Tanggal hardcopy tersimpan." gaya="tombol polos"
      anak={(g) => <Isian nama="tanggal" type="date" max={hariIni} label="Tanggal hardcopy diterima" defaultValue={awal ?? hariIni} galat={g} />}
    />
  );
}

export function BatalkanPendaftaran({ id }: { id: string }) {
  return (
    <FormDialog
      alamat={`/api/permohonan/${id}/batalkan`} tombol="Batalkan pendaftaran" judul="Batalkan pendaftaran" simpan="Batalkan pendaftaran" berhasil="Pendaftaran dibatalkan dan tetap tercatat." gaya="tombol polos"
      anak={(g) => (
        <>
          <p>Gunakan ini bila permohonan salah daftar. Datanya tetap tersimpan, tetapi tidak bisa dilacak dan tidak bisa diaktifkan kembali.</p>
          <Bungkus nama="alasan" label="Alasan" galat={g}><textarea {...sifat("alasan", g)} /></Bungkus>
        </>
      )}
    />
  );
}

