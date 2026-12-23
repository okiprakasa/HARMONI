"use client";
import { FormDialog } from "./form-dialog";
import { Bungkus, Isian, sifat } from "./isian";
type F = { topik: string; pertanyaan: string; jawaban: string; dasar: string; catatan?: string | null };
export function SuntingFaq({ id, awal, topik }: { id?: string; awal?: F; topik: string[] }) {
  return (
    <FormDialog
      alamat={id ? `/api/faq/${id}` : "/api/faq"} cara={id ? "PUT" : "POST"} tombol={id ? "Sunting" : "Tulis FAQ baru"} judul={id ? "Sunting FAQ" : "FAQ baru"} simpan="Ajukan ke Kasi" berhasil="FAQ diajukan dan menunggu persetujuan Kasi." gaya={id ? "tombol polos" : "tombol utama"} untuk={awal?.pertanyaan}
      anak={(g) => (
        <>
          <Isian nama="topik" label="Topik" list="daftar-topik" defaultValue={awal?.topik} galat={g} />
          <datalist id="daftar-topik">{topik.map((t) => <option key={t} value={t} />)}</datalist>
          <Isian nama="pertanyaan" label="Pertanyaan" defaultValue={awal?.pertanyaan} galat={g} />
          <Bungkus nama="jawaban" label="Jawaban" galat={g}><textarea {...sifat("jawaban", g)} rows={6} defaultValue={awal?.jawaban} /></Bungkus>
          <Isian nama="dasar" label="Dasar" placeholder="PMK 194/PMK.04/2016 Pasal ..." defaultValue={awal?.dasar} galat={g} />
          <Isian nama="catatan" label="Catatan untuk Klasbar (boleh kosong)" defaultValue={awal?.catatan ?? ""} bantu="Tidak tampil di halaman FAQ." />
        </>
      )}
    />
  );
}
export function KembalikanFaq({ id, untuk }: { id: string; untuk: string }) {
  return (
    <FormDialog
      alamat={`/api/faq/${id}/setujui`} tetap={{ setuju: false }} tombol="Kembalikan ke pengusul" untuk={untuk} judul="Kembalikan ke pengusul" simpan="Kembalikan ke pengusul" berhasil="Usulan dikembalikan. Pengusul diberi tahu." gaya="tombol polos"
      anak={(g) => <Bungkus nama="alasan" label="Yang perlu diperbaiki" galat={g}><textarea {...sifat("alasan", g)} rows={4} /></Bungkus>}
    />
  );
}
