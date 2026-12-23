"use client";
import { useState } from "react";
import { Dialog } from "./dialog";
import { FormDialog } from "./form-dialog";
import { Bungkus, Galat, Isian, sifat } from "./isian";
import { KartuKode } from "./kartu-kode";
import { useKirim } from "./kirim";

export function BuatKode({ id }: { id: string }) {
  const [buka, setBuka] = useState(false);
  const { sibuk, galat, jalankan } = useKirim();
  const [kode, setKode] = useState<{ id_nadine: string; kode: string } | null>(null);
  if (kode) return <div className="lembar"><KartuKode {...kode} /></div>;
  return (
    <>
      <div><button type="button" className="tombol" onClick={() => setBuka(true)}>Buat kode verifikasi baru</button></div>
      <Dialog buka={buka} tutup={() => setBuka(false)} judul="Buat kode verifikasi baru">
        <div className="tumpuk">
          <h2>Buat kode verifikasi baru</h2>
          <p>Kode lama langsung tidak berlaku. Pastikan yang meminta adalah pemohon atau kuasanya.</p>
          <Galat galat={galat} />
          <div className="baris">
            <button type="button" className="tombol utama" disabled={sibuk} onClick={async () => { const h = await jalankan<{ id_nadine: string; kode: string }>(`/api/permohonan/${id}/kode`, {}); if (h) { setBuka(false); setKode(h); } }}>Buat kode baru</button>
            <button type="button" className="tombol" onClick={() => setBuka(false)}>Tutup</button>
          </div>
        </div>
      </Dialog>
    </>
  );
}

export function Bagikan({ id, pelaksana, kini }: { id: string; pelaksana: { id: string; nama: string; aktif: number }[]; kini: string | null }) {
  return (
    <FormDialog
      alamat={`/api/permohonan/${id}/bagikan`} tombol={kini ? "Ganti pelaksana" : "Bagikan berkas"} judul="Bagikan berkas" simpan="Simpan pelaksana" berhasil="Berkas sudah dibagikan."
      gaya={kini ? "tombol polos" : "tombol"}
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

export function UnggahDokumen({ id, jenis, maks, utama }: { id: string; jenis?: [string, string][]; maks: number; utama?: boolean }) {
  return (
    <FormDialog
      berkas alamat={`/api/permohonan/${id}/dokumen`} tombol={utama ? "Unggah data tambahan" : "Unggah dokumen"} judul={utama ? "Unggah data tambahan" : "Unggah dokumen"} gaya={utama ? "tombol utama" : "tombol"} simpan={utama ? "Unggah data tambahan" : "Unggah dokumen"} berhasil="Dokumen terunggah dan sedang dipindai antivirus."
      anak={(g) => (
        <>
          {jenis && <Bungkus nama="jenis" label="Jenis dokumen" galat={g}><select {...sifat("jenis", g)}>{jenis.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Bungkus>}
          <Isian nama="berkas" type="file" label="Berkas" accept=".pdf,.docx,.xlsx,.jpg,.jpeg,.png" galat={g} bantu={`PDF, DOCX, XLSX, JPG, atau PNG. Paling besar ${maks} MB.`} />
        </>
      )}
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

