"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Bungkus, Galat, Isian, sifat } from "./isian";
import { useJaga } from "./jaga";
import { useKabar } from "./kabar";
import { KartuKode } from "./kartu-kode";
import { bacaNaskah, cocokSeksi } from "@/lib/pustaka/nadine";
import { BANTU_DISPOSISI, kirimanDisposisi, RingkasDisposisi, susunDisposisi, type Disposisi, type Pelaksana } from "./disposisi";
import { BacaBerkas, isiFormulir, PanelIsi, Tempel } from "./isi-otomatis";
import { bacaForm, kirim, useKirim } from "./kirim";

export type AwalPermohonan = Record<string, string | null | undefined>;
type Hasil = { id: string; id_nadine: string; kode: string | null; terkirim?: boolean; asalBelumAda?: boolean; pesan?: string };
const PERUSAHAAN = ["nomor_surat", "tanggal_surat", "tanggal_diterima", "tanggal_lengkap", "seksi", "perusahaan", "alamat", "telepon", "email", "npwp", "nomor_identitas"];

/** Urutan isian mengikuti Lampiran huruf A PMK 194/PMK.04/2016. */
export function FormPermohonan({ id, awal: bawaan = {}, centang = {}, hariIni, seksi, adaNpwp, seksiTerkunci, pelaksana = [] }: { id?: string; awal?: AwalPermohonan; centang?: Record<string, boolean>; hariIni: string; seksi: string[]; adaNpwp?: boolean; seksiTerkunci?: string | null; pelaksana?: Pelaksana[] }) {
  const router = useRouter();
  const kabar = useKabar();
  const { sibuk, galat, jalankan } = useKirim(), jaga = useJaga();
  const [awal, setAwal] = useState(bawaan);
  const [jenis, setJenis] = useState(awal.jenis ?? "baru");
  const [contoh, setContoh] = useState(centang.ada_contoh ?? false);
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const formulir = useRef<HTMLFormElement>(null);
  const [disposisi, setDisposisi] = useState<Disposisi | null>(null), [ikutDisposisi, setIkutDisposisi] = useState(true);
  const [berkas, setBerkas] = useState<File | null>(null), [ikutBerkas, setIkutBerkas] = useState(true), [kabarTempel, setKabarTempel] = useState<string | null>(null);
  const tempel = (teks: string) => {
    const d = susunDisposisi(teks, pelaksana), n = bacaNaskah(teks)[0];
    if (d) { setDisposisi(d); setIkutDisposisi(true); }
    const banyak = isiFormulir(formulir.current!, {
      id_nadine: n?.id_nadine, nomor_surat: n?.nomor, perusahaan: n?.perusahaan, nama_barang: n?.barang,
      tanggal_diterima: d?.diterima ?? n?.tanggal, seksi: d?.orang?.seksi ?? cocokSeksi(d?.seksi ?? null, seksi),
    });
    setKabarTempel(banyak || d ? `${banyak} isian terisi dari Nadine. Periksa yang bertanda kuning.` : "Tidak ada yang dikenali di teks itu. Salin kartu naskahnya atau tabel tindak lanjutnya, lalu tempel lagi.");
    return banyak > 0 || Boolean(d);
  };
  const berikutnya = (a: AwalPermohonan) => { setAwal(a); setJenis("baru"); setContoh(false); setHasil(null); setDisposisi(null); setBerkas(null); setKabarTempel(null); scrollTo(0, 0); };
  if (hasil?.kode)
    return (
      <div className="tumpuk">
        <div className="lembar"><KartuKode id_nadine={hasil.id_nadine} kode={hasil.kode} terkirim={hasil.terkirim} /></div>
        {hasil.asalBelumAda && <p className="peringatan">PKSI yang ditinjau belum tercatat di HARMONI. Nomornya disimpan, dan tertaut sendiri setelah PKSI itu didaftarkan.</p>}
        {hasil.pesan && <p className="peringatan">{hasil.pesan}</p>}
        <div className="baris jangan-cetak"><Link className="tombol utama" href={`/permohonan/${hasil.id}`}>Buka permohonan</Link>{!id && <><button type="button" className="tombol" onClick={() => berikutnya(awal)}>Daftarkan barang lain dari perusahaan ini</button><button type="button" className="tombol polos" onClick={() => berikutnya(bawaan)}>Daftarkan permohonan lain</button></>}</div>
      </div>
    );
  const s = (nama: string) => ({ nama, galat, defaultValue: awal[nama] ?? "" });
  const cek = (nama: string, label: string) => <label className="pilih"><input type="checkbox" name={nama} defaultChecked={centang[nama]} />{label}</label>;
  return (
    <form
      ref={formulir} className="tumpuk" noValidate onInput={jaga.tandai}
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget;
        const d = bacaForm(f);
        const h = await jalankan<Hasil>(id ? `/api/permohonan/${id}` : "/api/permohonan", { ...d, ...(disposisi && ikutDisposisi && { disposisi: kirimanDisposisi(disposisi) }) }, id ? "PUT" : "POST");
        if (!h) return;
        if (berkas && ikutBerkas && !id) {
          const isi = new FormData();
          isi.set("jenis", "permohonan"); isi.set("berkas", berkas);
          const j = await kirim(`/api/permohonan/${h.id}/dokumen`, isi);
          if (!j.ok) h.pesan = `Permohonan sudah terdaftar, tetapi berkasnya belum tersimpan. ${j.galat} Unggah lagi dari halaman permohonan.`;
        }
        jaga.lepas();
        if (h.kode) {
          setAwal(Object.fromEntries(PERUSAHAAN.map((n) => [n, String(d[n] ?? "")])));
          setHasil({ ...h, id_nadine: String(d.id_nadine) }); scrollTo(0, 0); }
        else { kabar({ teks: "Perbaikan tersimpan." }); router.push(`/permohonan/${id}`); router.refresh(); }
      }}
    >
      {!id && (
        <PanelIsi judul="Isi tanpa mengetik" ket="Salin dari Nadine, atau pilih berkas permohonannya. Anda tinggal memeriksa.">
          <Tempel nama="Tempel dari Nadine" terbaca={tempel} bantu={`Salin kartu naskah permohonannya. ${BANTU_DISPOSISI}`} />
          <BacaBerkas nama="Isi dari berkas permohonan" untuk="permohonan" terbaca={(isi, b) => { setBerkas(b); setIkutBerkas(true); return isiFormulir(formulir.current!, isi); }} />
          {kabarTempel && <span className="kecil penuh-baris" role="status">{kabarTempel}</span>}
        </PanelIsi>
      )}
      {disposisi && (
        <section className="lembar rapat" aria-label="Disposisi dari Nadine">
          <h2>Disposisi dari Nadine</h2>
          <RingkasDisposisi d={disposisi} />
          <label className="pilih"><input type="checkbox" checked={ikutDisposisi} onChange={(e) => setIkutDisposisi(e.target.checked)} />{disposisi.orang && disposisi.sampai ? `Catat juga disposisinya sampai ke ${disposisi.orang.nama}` : "Catat juga disposisinya"}</label>
        </section>
      )}
      {berkas && <label className="pilih"><input type="checkbox" checked={ikutBerkas} onChange={(e) => setIkutBerkas(e.target.checked)} />Simpan {berkas.name} sebagai dokumen permohonan</label>}
      <p className="redup">Empat isian bertanda wajib harus diisi. Sisanya boleh menyusul.</p>
      {id && <input type="hidden" name="seksi_semula" value={bawaan.seksi ?? ""} />}
      <fieldset className="lembar">
        <legend>Naskah</legend>
        <div className="kisi">
          <Isian {...s("id_nadine")} label="ID Nadine permohonan (wajib)" aria-required inputMode="numeric" autoComplete="off" />
          <Bungkus nama="jenis" label="Jenis permohonan"><select {...sifat("jenis")} value={jenis ?? "baru"} onChange={(e) => setJenis(e.target.value)}><option value="baru">Baru</option><option value="peninjauan">Peninjauan (PMK 194/PMK.04/2016 Pasal 7)</option></select></Bungkus>
          {jenis === "peninjauan" && <Isian {...s("nomor_pksi_asal")} label="Nomor PKSI yang ditinjau" penuh />}
          <Isian {...s("nomor_surat")} label="Nomor surat permohonan" />
          <Isian {...s("tanggal_surat")} type="date" max={hariIni} label="Tanggal permohonan" />
          <Isian {...s("tanggal_diterima")} defaultValue={awal.tanggal_diterima || hariIni} type="date" max={hariIni} label="Tanggal diterima (wajib)" aria-required />
          <Isian {...s("tanggal_lengkap")} type="date" max={hariIni} label="Tanggal lengkap" bantu="Kosongkan bila sama dengan tanggal diterima. Hitungan 30 hari kerja memakai tanggal ini." />
          {seksiTerkunci ? <div className="isian"><span className="label">Seksi</span><p>{seksiTerkunci}</p><input type="hidden" name="seksi" value={seksiTerkunci} /><small>Berkas sudah dibagikan. Hanya Kasi yang bisa memindahkannya ke seksi lain.</small></div> : <Bungkus nama="seksi" label="Seksi tujuan" bantu="Boleh kosong bila disposisi belum turun."><select {...sifat("seksi", galat, true)} defaultValue={awal.seksi ?? ""}><option value="">Belum ditentukan</option>{seksi.map((x) => <option key={x}>{x}</option>)}</select></Bungkus>}
        </div>
      </fieldset>
      <fieldset className="lembar">
        <legend>Perusahaan</legend>
        <div className="kisi">
          <Isian {...s("perusahaan")} label="Nama perusahaan (wajib)" aria-required penuh autoComplete="off" />
          <Isian {...s("alamat")} label="Alamat perusahaan" penuh autoComplete="off" />
          <Isian {...s("telepon")} label="Telepon atau faks" autoComplete="off" />
          <Isian {...s("email")} type="email" label="Email pemohon" bantu="Kode verifikasi dikirim ke alamat ini." autoComplete="off" />
          <Isian {...s("npwp")} label="NPWP" inputMode="numeric" autoComplete="off" bantu={adaNpwp ? "Sudah tersimpan. Isi hanya bila ingin menggantinya." : "15 atau 16 digit, disimpan terenkripsi."} />
          <Isian {...s("nomor_identitas")} label="Nomor identitas kepabeanan" autoComplete="off" />
        </div>
      </fieldset>
      <fieldset className="lembar">
        <legend>Barang</legend>
        <div className="kisi">
          <Isian {...s("nama_barang")} label="Uraian barang (wajib)" aria-required penuh />
          <Isian {...s("merek")} label="Merek dan tipe atau model" />
          <Isian {...s("data_pendukung")} label="Data pendukung" placeholder="Misalnya brosur, MSDS" />
          <div className="isian penuh">
            <span className="label">Barang contoh</span>
            <label className="pilih"><input type="checkbox" name="ada_contoh" checked={contoh} onChange={(e) => setContoh(e.target.checked)} />Ada barang contoh</label>
            {contoh && cek("contoh_diminta", "Diminta kembali")}
          </div>
          <Isian {...s("pelabuhan")} label="Rencana pelabuhan pemasukan" />
          <Isian {...s("pos_pendapat")} label="Pendapat pos tarif" inputMode="numeric" />
          <Bungkus nama="uraian" label="Penjelasan barang" bantu="Proses pembuatan, cara kerja, komposisi, fungsi, spesifikasi, ukuran, kemasan." penuh><textarea {...sifat("uraian", galat, true)} defaultValue={awal.uraian ?? ""} rows={5} /></Bungkus>
          <div className="penuh">{cek("sedang_pib", "Barang sedang diajukan pemberitahuan pabean")}{cek("sedang_keberatan", "Barang sedang dalam proses keberatan atau banding")}</div>
        </div>
      </fieldset>
      <Galat galat={galat} />
      <div><button className="tombol utama" disabled={sibuk}>{sibuk ? "Menyimpan" : id ? "Simpan perbaikan" : "Daftarkan permohonan"}</button></div>
    </form>
  );
}
