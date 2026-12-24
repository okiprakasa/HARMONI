"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bungkus, Galat, Isian, sifat } from "./isian";
import { useJaga } from "./jaga";
import { useKabar } from "./kabar";
import { bacaForm, useKirim } from "./kirim";

type Pos = { pos: string; uraian: string; dipilih: boolean; alasan: string };
export type AwalKajian = { id?: string; versi?: string; tertaut?: string; diperiksa?: boolean; isi: Record<string, string | null>; pos: Pos[] };
let nomor = 0;
const baru = (p: Pos = { pos: "", uraian: "", dipilih: false, alasan: "" }) => ({ ...p, kunci: ++nomor });

export function FormKajian({ awal, hariIni }: { awal: AwalKajian; hariIni: string }) {
  // Isi saat halaman dibuka disimpan, supaya pembaruan di tengah pengisian tidak mengubah versinya.
  const [a] = useState(awal), router = useRouter(), kabar = useKabar();
  const { sibuk, galat, jalankan } = useKirim(), jaga = useJaga();
  const [pos, setPos] = useState(() => a.pos.map(baru));
  const ubah = (kunci: number, d: Partial<Pos>) => setPos((s) => s.map((x) => (x.kunci === kunci ? { ...x, ...d } : d.dipilih ? { ...x, dipilih: false } : x)));
  const s = (nama: string) => ({ nama, galat, defaultValue: a.isi[nama] ?? "" });
  const luas = (nama: string, label: string, bantu?: string, rows = 3) => <Bungkus nama={nama} label={label} galat={galat} bantu={bantu} penuh><textarea {...sifat(nama, galat, bantu)} rows={rows} defaultValue={a.isi[nama] ?? ""} /></Bungkus>;
  return (
    <form
      className="tumpuk" noValidate onInput={jaga.tandai}
      onSubmit={async (e) => {
        e.preventDefault();
        const h = await jalankan<{ id: string }>(a.id ? `/api/pustaka/${a.id}` : "/api/pustaka", { ...bacaForm(e.currentTarget), pos: pos.map(({ kunci: _k, ...x }) => x), versi: a.versi }, a.id ? "PUT" : "POST");
        if (h) { jaga.lepas(); kabar({ teks: "Lembar kajian tersimpan." }); router.push(`/pustaka/${h.id}`); router.refresh(); }
      }}
    >
      <fieldset className="lembar"><legend>Barang</legend>
        <div className="kisi">
          <Isian {...s("nama_barang")} label="Nama barang" penuh />
          <Isian {...s("bentuk")} label="Bentuk" bantu="Misalnya bubuk, cair, atau lembaran." />
          <Isian {...s("kemasan")} label="Kemasan" />
          {luas("komposisi", "Komposisi dan kadar")}{luas("fungsi", "Fungsi", undefined, 2)}{luas("proses", "Proses pembuatan")}
        </div>
      </fieldset>
      <fieldset className="lembar"><legend>Pos yang dipertimbangkan</legend>
        <div className="tumpuk">
          <p className="redup kecil">Tulis juga pos yang tidak dipilih beserta alasannya. Bagian ini paling berguna untuk kajian berikutnya.</p>
          {pos.map((x, i) => (
            <div key={x.kunci} className="kisi pos-uji" role="group" aria-label={`Pos ke-${i + 1}`}>
              <Isian nama={`pos.${i}.pos`} label="Pos" inputMode="numeric" value={x.pos} onChange={(e) => ubah(x.kunci, { pos: e.target.value })} galat={galat} bantu="4, 6, atau 8 digit." />
              <div className="isian"><span className="label">Putusan</span><label className="pilih"><input type="radio" name="pos-dipilih" checked={x.dipilih} onChange={() => ubah(x.kunci, { dipilih: true })} />Pos ini yang dipilih</label></div>
              <Isian nama={`pos.${i}.uraian`} label="Uraian pos (boleh kosong)" value={x.uraian} onChange={(e) => ubah(x.kunci, { uraian: e.target.value })} galat={galat} penuh />
              <Bungkus nama={`pos.${i}.alasan`} label={x.dipilih ? "Alasan dipilih" : "Alasan tidak dipilih"} galat={galat} penuh><textarea {...sifat(`pos.${i}.alasan`, galat)} rows={3} value={x.alasan} onChange={(e) => ubah(x.kunci, { alasan: e.target.value })} /></Bungkus>
              <div className="penuh"><button type="button" className="tombol polos" aria-label={`Hapus pos ${x.pos || `ke-${i + 1}`}`} onClick={() => { jaga.tandai(); setPos((d) => d.filter((y) => y.kunci !== x.kunci)); }}>Hapus pos ini</button></div>
            </div>
          ))}
          <div><button type="button" className="tombol" onClick={() => setPos((d) => [...d, baru()])}>Tambah pos</button></div>
        </div>
      </fieldset>
      <fieldset className="lembar"><legend>Klasifikasi dan bukti</legend>
        <div className="kisi">
          {a.tertaut ? <p className="penuh redup kecil">Nomor PKSI, tanggal, dan pos tarif dibaca dari permohonan {a.tertaut}, jadi tidak diisi di sini.</p> : <><Isian {...s("nomor_pksi")} label="Nomor PKSI" autoComplete="off" /><Isian {...s("tanggal_pksi")} type="date" max={hariIni} label="Tanggal PKSI" /><Isian {...s("pos_tarif")} label="Pos tarif penetapan" inputMode="numeric" bantu="8 digit." /></>}
          <Isian {...s("kumhs")} label="KUMHS yang dipakai" placeholder="KUMHS 1, KUMHS 6" />
          <Isian {...s("nomor_shpib")} label="Nomor SHPIB" autoComplete="off" />
          {luas("catatan_pos", "Catatan bagian, bab, atau subpos")}{luas("data_teknis", "Data teknis")}
        </div>
      </fieldset>
      <fieldset className="lembar"><legend>Pembelajaran</legend>
        <div className="kisi">{luas("titik_kritis", "Titik kritis", "Hal yang menentukan pilihan posnya.")}{luas("mudah_keliru", "Hal yang mudah keliru")}</div>
      </fieldset>
      <label className="pilih"><input type="checkbox" name="diperiksa" defaultChecked={a.diperiksa} />Isinya sudah dicocokkan dengan berkas aslinya</label>
      <Galat galat={galat} />
      <div className="baris"><button className="tombol utama" disabled={sibuk}>{sibuk ? "Menyimpan" : "Simpan lembar kajian"}</button><button type="button" className="tombol" onClick={async () => { if (await jaga.boleh()) { jaga.lepas(); router.back(); } }}>Tidak jadi</button></div>
    </form>
  );
}
