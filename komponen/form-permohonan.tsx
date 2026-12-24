"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Amplop3D, type KeadaanAmplop } from "./amplop-3d";
import { Ikon } from "./ikon";
import { Bungkus, Galat, Isian, sifat } from "./isian";
import { useJaga } from "./jaga";
import { useKabar } from "./kabar";
import { KartuKode } from "./kartu-kode";
import { bacaNaskah, cocokSeksi, permohonanMasuk, type Naskah } from "@/lib/pustaka/nadine";
import { BANTU_DISPOSISI, kirimanDisposisi, RingkasDisposisi, susunDisposisi, type Disposisi, type Pelaksana } from "./disposisi";
import { BacaBerkas, HanyaKomputer, isiFormulir, PanelIsi, Tempel } from "./isi-otomatis";
import { bacaForm, kirim, useKirim } from "./kirim";

export type AwalPermohonan = Record<string, string | null | undefined>;
type Hasil = { id: string; id_nadine: string; kode: string | null; terkirim?: boolean; asalBelumAda?: boolean; pesan?: string };
const PERUSAHAAN = ["nomor_surat", "tanggal_surat", "tanggal_diterima", "tanggal_lengkap", "seksi", "perusahaan", "alamat", "telepon", "email", "npwp", "nomor_identitas"];
const WAJIB = [["id_nadine", "ID Nadine"], ["tanggal_diterima", "Tanggal diterima"], ["perusahaan", "Perusahaan"], ["nama_barang", "Barang"]] as const;
const DARI_NADINE = ["id_nadine", "nomor_surat", "tanggal_surat", "perusahaan", "email", "nama_barang"];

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
  const [amplop, setAmplop] = useState<KeadaanAmplop>("diam"), [kurang, setKurang] = useState<string[]>([]);
  // Beberapa permohonan dari satu halaman Nadine didaftarkan satu per satu tanpa menyalin ulang.
  const [antre, setAntre] = useState<Naskah[]>([]), [dipilih, setDipilih] = useState<Naskah | null>(null), pilihanNaskah = useRef<HTMLDivElement>(null);
  // Di HP pilihannya muncul di belakang bilah simpan, jadi digulirkan sampai terlihat.
  useEffect(() => { pilihanNaskah.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [antre]);
  const periksa = () => setKurang(WAJIB.filter(([n]) => { const e = formulir.current?.elements.namedItem(n); return e instanceof HTMLInputElement && !e.value.trim(); }).map(([n]) => n));
  useEffect(periksa, [hasil]);
  const isiNaskah = (n: Naskah | undefined, d: Disposisi | null) => {
    const f = formulir.current!;
    // Isian dari permohonan yang dipilih sebelumnya dibuang dulu, supaya dua permohonan tidak tercampur.
    if (n && dipilih && dipilih !== n) for (const nama of DARI_NADINE) { const e = f.elements.namedItem(nama); if (e instanceof HTMLInputElement && "terisi" in e.dataset) { e.value = ""; delete e.dataset.terisi; } }
    if (n) setDipilih(n);
    const banyak = isiFormulir(f, {
      id_nadine: n?.id_nadine, nomor_surat: n?.nomor, perusahaan: n?.perusahaan, nama_barang: n?.barang, email: n?.email, tanggal_surat: n?.rinci ? n.tanggal : null,
      tanggal_diterima: d?.diterima ?? n?.tanggal_disposisi ?? (n?.rinci ? null : n?.tanggal), seksi: d?.orang?.seksi ?? cocokSeksi(d?.seksi ?? null, seksi),
    });
    setAmplop(banyak || d ? "selesai" : "diam");
    setKabarTempel(banyak || d ? `${banyak} isian terisi dari Nadine. Periksa yang bertanda kuning.${n?.terpotong ? " Judulnya terpotong di Nadine, jadi lengkapi uraian barangnya." : ""}` : "Tidak ada yang dikenali di teks itu. Salin kartu naskahnya atau tabel tindak lanjutnya, lalu tempel lagi.");
    return banyak > 0 || Boolean(d);
  };
  const tempel = (teks: string) => {
    const d = susunDisposisi(teks, pelaksana), semua = bacaNaskah(teks, hariIni), masuk = semua.length > 1 ? semua.filter(permohonanMasuk) : semua;
    if (d) { setDisposisi(d); setIkutDisposisi(true); }
    setAntre(masuk.length > 1 ? masuk : []);
    if (masuk.length > 1) { setKabarTempel(null); return true; }
    return isiNaskah(masuk[0], d);
  };
  const berikutnya = (a: AwalPermohonan) => { setAwal(a); setJenis("baru"); setContoh(false); setHasil(null); setDisposisi(null); setBerkas(null); setKabarTempel(null); setAmplop("diam"); setDipilih(null); scrollTo(0, 0); };
  if (hasil?.kode)
    return (
      <div className="tumpuk">
        <div className="lembar hasil-daftar"><KartuKode id_nadine={hasil.id_nadine} kode={hasil.kode} terkirim={hasil.terkirim} /><Amplop3D keadaan="selesai" besar /></div>
        {hasil.asalBelumAda && <p className="peringatan">PKSI yang ditinjau belum tercatat di HARMONI. Nomornya disimpan, dan tertaut sendiri setelah PKSI itu didaftarkan.</p>}
        {hasil.pesan && <p className="peringatan">{hasil.pesan}</p>}
        <div className="baris jangan-cetak"><Link className="tombol utama" href={`/permohonan/${hasil.id}`}>Buka permohonan</Link>{!id && <><button type="button" className="tombol" onClick={() => berikutnya(awal)}>Daftarkan barang lain dari perusahaan ini</button><button type="button" className="tombol polos" onClick={() => berikutnya(bawaan)}>{antre.length ? `Daftarkan permohonan berikutnya (${antre.length} lagi)` : "Daftarkan permohonan lain"}</button></>}</div>
      </div>
    );
  const s = (nama: string) => ({ nama, galat, defaultValue: awal[nama] ?? "" });
  const cek = (nama: string, label: string) => <label className="pilih"><input type="checkbox" name={nama} defaultChecked={centang[nama]} />{label}</label>;
  return (
    <form
      ref={formulir} className="tumpuk" noValidate onInput={() => { jaga.tandai(); periksa(); }}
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
          setAntre((a) => a.filter((n) => n.id_nadine !== String(d.id_nadine)));
          setAwal(Object.fromEntries(PERUSAHAAN.map((n) => [n, String(d[n] ?? "")])));
          setHasil({ ...h, id_nadine: String(d.id_nadine) }); scrollTo(0, 0); }
        else { kabar({ cap: true, teks: "Perbaikan tersimpan." }); router.push(`/permohonan/${id}`); router.refresh(); }
      }}
    >
      {!id && (
        <PanelIsi judul="Isi tanpa mengetik" ket={<>Tempel salinan dari Nadine, atau pilih berkas permohonannya.<HanyaKomputer>Boleh juga menekan Ctrl+V atau menjatuhkan berkasnya di mana saja.</HanyaKomputer></>} keadaan={amplop}>
          <Tempel nama="Tempel dari Nadine" terbaca={tempel} bantu={`Salin kartu naskah permohonannya. ${BANTU_DISPOSISI}`} />
          <BacaBerkas nama="Isi dari berkas permohonan" untuk="permohonan" keadaan={setAmplop} terbaca={(isi, b) => { setBerkas(b); setIkutBerkas(true); return isiFormulir(formulir.current!, isi); }} />
          {kabarTempel && <span className="kecil penuh-baris" role="status">{kabarTempel}</span>}
          {antre.length > 0 && (
            <div ref={pilihanNaskah} className="penuh-baris pilih-naskah" role="group" aria-label="Permohonan dari Nadine">
              <strong>{antre.length > 1 ? `${antre.length} permohonan terbaca. Mana yang didaftarkan sekarang?` : "Satu permohonan lagi dari Nadine"}</strong>
              {antre.map((n) => <button key={n.id_nadine ?? n.hal} type="button" className="tombol" aria-pressed={dipilih === n} onClick={() => isiNaskah(n, disposisi)}><span>{n.perusahaan ?? n.hal}</span>{n.barang && <span className="redup kecil">{n.barang}</span>}</button>)}
            </div>
          )}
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
      <div className="bilah-simpan">
        {kurang.length ? (
          <div className="sisa-wajib"><span className="kecil">Belum diisi</span>{WAJIB.filter(([n]) => kurang.includes(n)).map(([n, label]) => <button key={n} type="button" onClick={() => { const e = formulir.current?.elements.namedItem(n); if (e instanceof HTMLElement) { e.scrollIntoView({ block: "center" }); e.focus({ preventScroll: true }); } }}>{label}</button>)}</div>
        ) : <span className="siap-simpan"><Ikon nama="selesai" ukuran={20} />Isian wajib sudah lengkap</span>}
        <button className="tombol utama" disabled={sibuk}>{sibuk ? "Menyimpan" : id ? "Simpan perbaikan" : "Daftarkan permohonan"}</button>
      </div>
    </form>
  );
}
