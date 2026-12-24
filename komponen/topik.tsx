"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Terpotong } from "@/lib/pustaka/baca-berkas";
import { bacaSurat } from "@/lib/pustaka/formulir";
import { bacaIsiNaskah, bacaKartu, JENIS_NASKAH, jenisNaskah, kelompokTag, kunciNaskah, rapiTag, type AsalNaskah, type IsiNaskah, type JenisNaskah, type UsulTindak } from "@/lib/pustaka/topik";
import { tglPanjang, tglPendek } from "@/lib/waktu";
import { Amplop3D, LayarJatuh } from "./amplop-3d";
import { Dialog } from "./dialog";
import { FormDialog, TombolKirim } from "./form-dialog";
import { Ikon } from "./ikon";
import { HanyaKomputer, JENIS_BERKAS, Tempel } from "./isi-otomatis";
import { Bungkus, Galat, Isian, sifat } from "./isian";
import { useKabar } from "./kabar";
import { kirim, useKirim } from "./kirim";
import { useTangkap } from "./tangkap";
import { Laci3D } from "./topik-3d";

const BANTU = "Di Nadine, saring daftar dengan tagnya, blok kartunya, lalu salin. Satu halaman sekaligus juga boleh.";
const adaKartu = (t: string, hariIni: string) => { const h = bacaKartu(t, hariIni); return h.kartu.length + h.tertutup > 0; };

/** Kartu Nadine menjadi topik menurut tagnya. Di halaman satu topik, semuanya masuk ke topik itu. */
export function TempelTopik({ topik, milik = [], hariIni, utama }: { topik?: { id: string; nama: string }; milik?: string[]; hariIni: string; utama?: boolean }) {
  const [buka, setBuka] = useState(false), [teks, setTeks] = useState(""), [asal, setAsal] = useState<AsalNaskah>("masuk"), [ubahan, setUbahan] = useState<Record<string, boolean>>({}), [semua, setSemua] = useState("");
  const letak = useRef<HTMLSpanElement>(null), router = useRouter(), kabar = useKabar(), { sibuk, galat, setGalat, jalankan } = useKirim();
  const h = bacaKartu(teks, hariIni, asal), kartu = h.kartu.slice(0, 100), tag = topik ? [] : kelompokTag(kartu);
  const punya = (nama: string) => milik.some((m) => rapiTag(m) === rapiTag(nama));
  // Tag yang ada di setiap kartu berarti daftarnya memang sedang disaring dengan tag itu.
  const dipilih = (g: (typeof tag)[number]) => ubahan[rapiTag(g.nama)] ?? (punya(g.nama) || g.kartu.length === kartu.length);
  const kelompok = [...tag.filter(dipilih).map((g) => ({ nama: g.nama, naskah: g.kartu })), ...(semua.trim() && kartu.length ? [{ nama: semua.trim(), naskah: kartu }] : [])];
  const mulai = (t = "") => { setTeks(t); setUbahan({}); setSemua(""); setGalat(null); setBuka(true); };
  const baca = (t: string) => { if (!adaKartu(t, hariIni)) return false; setTeks(t); setUbahan({}); return true; };
  useTangkap({ tempel: (t) => { if (!adaKartu(t, hariIni)) return false; mulai(t); return true; }, letak: () => letak.current });
  const siap = topik ? kartu.length > 0 : kelompok.length > 0;
  const simpan = async () => {
    const j = topik ? await jalankan<{ baru: number; sudah: number }>(`/api/topik/${topik.id}/naskah`, { naskah: kartu }) : await jalankan<{ baru: number; topik: number; id: string | null }>("/api/topik/tempel", { kelompok });
    if (!j) return;
    setBuka(false);
    kabar({ teks: j.baru ? `${j.baru} naskah masuk${"topik" in j ? ` ke ${j.topik} topik` : " ke topik ini"}.` : "Semua naskah itu sudah ada, dan datanya dilengkapi.", cap: true });
    if ("id" in j && j.id) router.push(`/topik/${j.id}`);
    router.refresh();
  };
  return (
    <>
      <span ref={letak} hidden />
      <button type="button" className={utama ? "tombol utama" : "tombol"} onClick={() => mulai()}><Ikon nama="surat" ukuran={20} />Tempel dari Nadine</button>
      <Dialog buka={buka} tutup={() => setBuka(false)} judul="Tempel dari Nadine">
        <form className="tumpuk" noValidate onSubmit={(e) => { e.preventDefault(); void simpan(); }}>
          <div className="kepala-tempel">
            <Amplop3D keadaan={kartu.length ? "selesai" : "diam"} />
            <div className="rapat">
              <h2>{topik ? `Tambah naskah ke ${topik.nama}` : "Tempel dari Nadine"}</h2>
              <p role="status">{teks ? `${kartu.length} naskah terbaca${h.kartu.length > kartu.length ? ` dari ${h.kartu.length}. Tempel sisanya setelah ini` : ""}.${h.tertutup ? ` ${h.tertutup} naskah rahasia atau terbatas dibuang.` : ""}` : <>{BANTU}<HanyaKomputer>Bisa juga langsung dengan Ctrl+V.</HanyaKomputer></>}</p>
            </div>
          </div>
          <fieldset className="pilihan-asal">
            <legend>Disalin dari</legend>
            {([["masuk", "Disposisi Masuk"], ["keluar", "Konsep"]] as const).map(([n, t]) => <label key={n} className="pilih"><input type="radio" name="asal" value={n} checked={asal === n} onChange={() => setAsal(n)} />{t}</label>)}
          </fieldset>
          <div className="baris isi-cepat"><Tempel nama={teks ? "Tempel ulang" : "Tempel"} utama={!teks} bantu={BANTU} terbaca={baca} /></div>
          {tag.length > 0 && (
            <fieldset className="pilihan-tag">
              <legend>Topik dari tag</legend>
              {tag.map((g) => <label key={rapiTag(g.nama)} className="pilih"><input type="checkbox" checked={dipilih(g)} onChange={(e) => setUbahan({ ...ubahan, [rapiTag(g.nama)]: e.target.checked })} /><span>{g.nama}</span><span className="redup kecil">{g.kartu.length} naskah, {punya(g.nama) ? "ditambahkan ke topik yang ada" : "topik baru"}</span></label>)}
            </fieldset>
          )}
          {!topik && kartu.length > 0 && <Isian nama="nama" label={tag.length ? "Masukkan semuanya juga ke topik (boleh kosong)" : "Nama topik"} value={semua} onChange={(e) => setSemua(e.target.value)} maxLength={80} autoComplete="off" list="topik-milik" galat={galat} />}
          {!topik && <datalist id="topik-milik">{milik.map((m) => <option key={m} value={m} />)}</datalist>}
          {kartu.length > 0 && (
            <details className="tanya"><summary>Lihat {kartu.length} naskah yang terbaca</summary>
              <ul className="ringkas-banyak">{kartu.map((k) => <li key={kunciNaskah(k.nomor, k.id_nadine)}><span>{k.hal}</span><span className="redup kecil">{[JENIS_NASKAH[k.jenis], k.nomor ?? "belum bernomor", k.tanggal ? tglPendek(k.tanggal) : "tanggal belum pasti"].join(", ")}</span></li>)}</ul>
            </details>
          )}
          {h.tagTersisa > 0 && !topik && <p className="kecil redup">{h.tagTersisa} naskah punya tag lain yang disingkat Nadine menjadi "+1 lainnya", jadi tag itu tidak ikut terbaca.</p>}
          {teks && <p className="kecil redup">Tanda gembok di Nadine tidak selalu ikut tersalin. Pastikan tidak ada naskah rahasia di daftar ini.</p>}
          <Galat galat={galat} kolom={["nama"]} />
          <div className="baris">
            {teks && <button className="tombol utama" disabled={sibuk || !siap}>{sibuk ? "Menyimpan" : topik ? `Simpan ${kartu.length} naskah` : `Simpan ke ${kelompok.length} topik`}</button>}
            <button type="button" className="tombol" onClick={() => setBuka(false)}>Tidak jadi</button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

type Ada = { id: string; kunci: string; nomor: string | null; hal: string; dibaca: boolean };
type Hasil = { nomor: string | null; hal: string | null; tanggal: string | null; ocr: boolean; terpotong?: Terpotong; rujukan: { nomor: string; ikut: boolean }[]; tindak: (UsulTindak & { ikut: boolean })[] };
const PANJANG = 80;
/** Membaca satu surat. Yang disimpan hanya nomor yang dirujuk dan tindak lanjut yang dicentang, bukan suratnya. */
export function BacaIsi({ id, naskah, hariIni }: { id: string; naskah: Ada[]; hariIni: string }) {
  const [buka, setBuka] = useState(false), [hasil, setHasil] = useState<Hasil | null>(null), [ke, setKe] = useState(""), [membaca, setMembaca] = useState(false), [salah, setSalah] = useState("");
  const letak = useRef<HTMLSpanElement>(null), pilihan = useRef<HTMLInputElement>(null), sesi = useRef(0), router = useRouter(), kabar = useKabar(), { sibuk, galat, setGalat, jalankan } = useKirim();
  const mulai = () => { sesi.current++; setHasil(null); setKe(""); setSalah(""); setMembaca(false); setGalat(null); setBuka(true); };
  const tutup = () => { sesi.current++; setMembaca(false); setBuka(false); };
  const terima = (s: { nomor?: string; tanggal?: string; hal?: string }, n: IsiNaskah, ocr: boolean, terpotong?: Terpotong) => {
    const nomor = n.nomor ?? s.nomor ?? null, ada = nomor && naskah.find((x) => x.kunci === kunciNaskah(nomor, null));
    setSalah("");
    setHasil({ nomor, hal: s.hal ?? null, tanggal: s.tanggal ?? null, ocr, terpotong, rujukan: n.rujukan.filter((r) => r !== nomor).map((r) => ({ nomor: r, ikut: true })), tindak: n.tindak.map((t) => ({ ...t, ikut: true })) });
    setKe(ada ? ada.id : nomor && s.hal ? "baru" : "");
  };
  const bacaTempelan = (t: string) => {
    if (t.trim().length < PANJANG) return false;
    const n = bacaIsiNaskah(t);
    if (n.tertutup) { setHasil(null); setSalah("Naskah ini bersifat rahasia atau terbatas, jadi isinya tidak dibaca dan tidak disimpan."); } else terima(bacaSurat(t), n, false);
    return true;
  };
  const bacaBerkas = async (f: File) => {
    const kini = ++sesi.current, d = new FormData();
    d.set("untuk", "topik"); d.set("berkas", f);
    setHasil(null); setSalah(""); setMembaca(true);
    const j = await kirim<{ isi: { nomor?: string; tanggal?: string; hal?: string }; naskah: IsiNaskah; ocr: boolean; terpotong?: Terpotong }>("/api/baca-berkas", d);
    if (kini !== sesi.current) return;
    setMembaca(false);
    if (j.ok) terima(j.data.isi, j.data.naskah, j.data.ocr, j.data.terpotong); else setSalah(j.galat);
  };
  const seret = useTangkap({
    tempel: (t) => { if (t.trim().length < 200 || adaKartu(t, hariIni)) return false; mulai(); bacaTempelan(t); return true; },
    berkas: (f) => { mulai(); void bacaBerkas(f[0]!); }, letak: () => letak.current,
  });
  const ada = hasil !== null;
  useEffect(() => { if (ada) pilihan.current?.dispatchEvent(new Event("input", { bubbles: true })); }, [ada]);
  const ubahTindak = (i: number, isi: Partial<Hasil["tindak"][number]>) => setHasil((h) => h && { ...h, tindak: h.tindak.map((t, j) => (j === i ? { ...t, ...isi } : t)) });
  const simpan = async () => {
    const h = hasil!, baru = ke === "baru" ? { nomor: h.nomor, hal: h.hal, jenis: jenisNaskah(h.hal!), asal: "masuk", tanggal: h.tanggal } : null;
    const j = await jalankan<{ baru: number; sudah: number }>(`/api/topik/${id}/isi`, { naskah_id: baru ? null : ke, naskah: baru, tanggal_surat: h.tanggal, rujukan: h.rujukan.filter((r) => r.ikut).map((r) => r.nomor), tindak: h.tindak.filter((t) => t.ikut).map(({ ikut: _, ...t }) => t) });
    if (!j) return;
    setBuka(false);
    const sudah = j.sudah ? ` ${j.sudah} sudah tercatat sebelumnya.` : "";
    kabar({ teks: j.baru ? `Isi naskah tercatat dengan ${j.baru} tindak lanjut.${sudah}` : j.sudah ? `Tidak ada tindak lanjut baru.${sudah}` : "Isi naskah tercatat.", cap: true });
    router.refresh();
  };
  return (
    <>
      <LayarJatuh seret={seret} teks="Suratnya dibaca untuk mencari tindak lanjut dan surat yang dirujuk." />
      <span ref={letak} hidden />
      <button type="button" className="tombol" onClick={mulai}><Ikon nama="teliti" ukuran={20} />Baca isi surat</button>
      <Dialog buka={buka} tutup={tutup} judul="Baca isi surat">
        <JatuhDiSini terima={(f) => void bacaBerkas(f)} />
        <form className="tumpuk" noValidate onSubmit={(e) => { e.preventDefault(); void simpan(); }}>
          <div className="kepala-tempel">
            <Amplop3D keadaan={membaca ? "membaca" : hasil ? "selesai" : "diam"} />
            <div className="rapat">
              <h2>Baca isi surat</h2>
              <p role="status">{membaca ? "Membaca surat" : hasil ? `Ditemukan ${hasil.tindak.length} usulan tindak lanjut dan ${hasil.rujukan.length} surat yang dirujuk. Cocokkan dengan suratnya, lalu simpan.` : "Pilih berkas suratnya atau tempel isinya. Suratnya tidak disimpan. Jangan memakai naskah rahasia atau terbatas."}</p>
            </div>
          </div>
          <div className="baris isi-cepat">
            <button type="button" className={hasil ? "tombol" : "tombol utama"} disabled={membaca} onClick={() => pilihan.current?.click()}><Ikon nama="isi" ukuran={20} />Pilih berkas surat</button>
            <input ref={pilihan} type="file" hidden accept={JENIS_BERKAS} aria-label="Pilih berkas surat" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void bacaBerkas(f); }} />
            <Tempel nama="Tempel isi surat" bantu="Buka suratnya, blok seluruh isinya, lalu salin." terbaca={bacaTempelan} />
          </div>
          {salah && <p className="galat" role="alert">{salah}</p>}
          {hasil && (
            <>
              {hasil.ocr && <p className="peringatan">Berkas ini hasil pindai, jadi nomor dan tanggalnya bisa salah baca.</p>}
              {hasil.terpotong && <p className="peringatan">Hanya {hasil.terpotong.dibaca} dari {hasil.terpotong.semua} halaman yang dibaca. Periksa sendiri halaman sisanya, lalu catat tindak lanjutnya di topik ini.</p>}
              <Bungkus nama="naskah" label="Naskah yang dibaca" bantu={[hasil.nomor, hasil.tanggal && tglPanjang(hasil.tanggal)].filter(Boolean).join(", ") || undefined}>
                <select {...sifat("naskah", null, hasil.nomor || hasil.tanggal)} value={ke} onChange={(e) => setKe(e.target.value)}>
                  <option value="">Belum dipilih</option>{hasil.nomor && hasil.hal && <option value="baru">Tambahkan sebagai naskah baru</option>}
                  {naskah.map((n) => <option key={n.id} value={n.id}>{[n.nomor, n.hal].filter(Boolean).join(", ").slice(0, 120)}</option>)}
                </select>
              </Bungkus>
              {naskah.some((n) => n.id === ke && n.dibaca) && <p className="peringatan">Isi naskah ini sudah pernah dicatat. Tindak lanjut yang sama tidak disimpan dua kali.</p>}
              {hasil.tindak.length > 0 && <fieldset className="usul-tindak"><legend>Tindak lanjut</legend>
                {hasil.tindak.map((t, i) => (
                  <div key={i} className="usul-satu">
                    <label className="pilih"><input type="checkbox" checked={t.ikut} onChange={(e) => ubahTindak(i, { ikut: e.target.checked })} />Simpan tindak lanjut {i + 1}</label>
                    {t.ikut ? <div className="kisi">
                      <Bungkus nama={`isi-${i}`} label="Yang harus dikerjakan" penuh><textarea {...sifat(`isi-${i}`)} rows={3} maxLength={600} value={t.isi} onChange={(e) => ubahTindak(i, { isi: e.target.value })} /></Bungkus>
                      <Isian nama={`pelaku-${i}`} label="Pelaku" value={t.pelaku ?? ""} maxLength={150} autoComplete="off" onChange={(e) => ubahTindak(i, { pelaku: e.target.value })} />
                      <Isian nama={`tenggat-${i}`} label="Tenggat" type="date" value={t.tenggat ?? ""} onChange={(e) => ubahTindak(i, { tenggat: e.target.value })} />
                    </div> : <p className="redup kecil">{t.isi}</p>}
                  </div>
                ))}
              </fieldset>}
              {hasil.rujukan.length > 0 && <fieldset className="pilihan-tag"><legend>Surat yang dirujuk</legend>{hasil.rujukan.map((r, i) => <label key={r.nomor} className="pilih"><input type="checkbox" checked={r.ikut} onChange={(e) => setHasil({ ...hasil, rujukan: hasil.rujukan.map((x, j) => (j === i ? { ...x, ikut: e.target.checked } : x)) })} /><span>{r.nomor}</span><span className="redup kecil">{naskah.some((n) => n.kunci === kunciNaskah(r.nomor, null)) ? "ada di topik ini" : "belum ada di topik ini"}</span></label>)}</fieldset>}
            </>
          )}
          <Galat galat={galat} />
          <div className="baris">
            {hasil && <button className="tombol utama" disabled={sibuk || !ke}>{sibuk ? "Menyimpan" : "Simpan isi naskah"}</button>}
            <button type="button" className="tombol" onClick={tutup}>Tidak jadi</button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
function JatuhDiSini({ terima }: { terima: (f: File) => void }) {
  const letak = useRef<HTMLSpanElement>(null), seret = useTangkap({ berkas: (f) => terima(f[0]!), letak: () => letak.current });
  return <><span ref={letak} hidden /><LayarJatuh seret={seret} teks="Suratnya dibaca untuk mencari tindak lanjut dan surat yang dirujuk." /></>;
}

export type ButirTindak = { id: string; isi: string; pelaku: string | null; tenggat: string | null; tanda: { teks: string; gaya: string } | null; selesai: boolean; topik: { id: string; nama: string }; naskah?: { id: string; nama: string } | null };
/** Mencentang langsung menyimpan, dan bisa diurungkan. */
export function DaftarTindak({ butir, ubah, denganTopik }: { butir: ButirTindak[]; ubah: boolean; denganTopik?: boolean }) {
  const router = useRouter(), kabar = useKabar(), [kini, setKini] = useState<Record<string, boolean>>({}), [galat, setGalat] = useState("");
  // Setelah halaman membawa keadaan yang baru, centang sementaranya tidak diperlukan lagi.
  useEffect(() => setKini({}), [butir]);
  const atur = async (b: ButirTindak, selesai: boolean, urung?: boolean) => {
    setKini((k) => ({ ...k, [b.id]: selesai })); setGalat("");
    const j = await kirim(`/api/topik/${b.topik.id}/atur-tindak`, { tindak_id: b.id, selesai });
    if (!j.ok) { setKini((k) => ({ ...k, [b.id]: !selesai })); return setGalat(j.galat); }
    if (!urung) kabar({ teks: selesai ? "Tindak lanjut selesai." : "Tindak lanjut dibuka lagi.", cap: selesai, aksi: { nama: "Urungkan", kerjakan: () => void atur(b, !selesai, true) } });
    router.refresh();
  };
  return (
    <>
      <ul className="daftar-tindak">
        {butir.map((b) => {
          const sudah = kini[b.id] ?? b.selesai, ket = [b.pelaku, b.tenggat && tglPanjang(b.tenggat)].filter(Boolean).join(", ");
          return (
            <li key={b.id} className={sudah ? "sudah" : undefined}>
              {ubah ? <label className="centang"><input type="checkbox" checked={sudah} onChange={(e) => void atur(b, e.target.checked)} aria-label={`Selesai: ${b.isi.slice(0, 120)}`} /></label> : <span className="wadah-ikon redup"><Ikon nama={sudah ? "selesai" : "jam"} ukuran={22} /></span>}
              <div>
                <span className="isi-tindak">{b.isi}</span>
                {ket && <span className="redup kecil">{ket}</span>}
                {denganTopik && <Link className="kecil" href={`/topik/${b.topik.id}`}>{b.topik.nama}</Link>}
                {b.naskah && <a className="kecil" href={`#naskah-${b.naskah.id}`}>{b.naskah.nama}</a>}
              </div>
              <span className={`tanda ${sudah ? "selesai" : (b.tanda?.gaya ?? "biasa")}`}>{sudah ? "Selesai" : b.tanda?.teks}</span>
              {ubah && !denganTopik && <TombolKirim alamat={`/api/topik/${b.topik.id}/atur-tindak`} isi={{ tindak_id: b.id, hapus: true }} nama="Hapus" untuk={b.isi.slice(0, 80)} berhasil="Tindak lanjut dihapus." yakin="Tindak lanjut ini hilang dari topik. Bila sudah dikerjakan, cukup centang selesai." />}
            </li>
          );
        })}
      </ul>
      {galat && <p className="galat" role="alert">{galat}</p>}
    </>
  );
}

function SalinNomor({ nomor }: { nomor: string }) {
  const kabar = useKabar();
  return <button type="button" className="tombol polos kecil" aria-label={`Salin nomor ${nomor}`} onClick={() => void navigator.clipboard?.writeText(nomor).then(() => kabar({ teks: `Nomor ${nomor} disalin.` }), () => kabar({ teks: "Nomornya belum tersalin. Blok lalu salin sendiri." }))}>Salin nomor</button>;
}
export type ButirNaskah = Ada & { jenis: JenisNaskah; asal: string; urgensi: string | null; tanggal: string | null; tanggal_surat: string | null; id_nadine: string[]; tag: string[]; rujukan: string[]; dibaca: boolean; diganti: { oleh: string; nama: string; pasti: boolean } | null };
const namaTanggal = (n: ButirNaskah) => (n.tanggal ? tglPendek(n.tanggal) : "Belum pasti");

/** Laci 3D untuk membuka naskah dengan cepat, lalu garis waktunya. Keduanya memakai saringan yang sama. */
export function NaskahTopik({ id, naskah, ubah }: { id: string; naskah: ButirNaskah[]; ubah: boolean }) {
  const [saring, setSaring] = useState<JenisNaskah | null>(null), [letak, setLetak] = useState(0);
  const ada = (Object.keys(JENIS_NASKAH) as JenisNaskah[]).map((j) => [j, naskah.filter((n) => n.jenis === j).length] as const).filter(([, n]) => n);
  const pakai = ada.some(([j]) => j === saring) ? saring : null, tampil = pakai ? naskah.filter((n) => n.jenis === pakai) : naskah, pilih = Math.min(letak, tampil.length - 1), n = tampil[pilih]!;
  const cari = new Map(naskah.map((x) => [x.kunci, x]));
  const kurang = [...new Set(naskah.flatMap((x) => x.rujukan))].filter((r) => !cari.has(kunciNaskah(r, null)));
  return (
    <>
      {ada.length > 1 && <div className="titian" role="group" aria-label="Saring naskah">{[[null, "Semua", naskah.length] as const, ...ada.map(([j, x]) => [j, JENIS_NASKAH[j], x] as const)].map(([j, nama, x]) => <button key={nama} type="button" aria-current={j === pakai || undefined} onClick={() => { setSaring(j); setLetak(0); }}>{nama} ({x})</button>)}</div>}
      {tampil.length > 1 && (
        <section className="lembar laci-naskah" aria-label="Laci naskah">
          <Laci3D jenis={tampil.map((x) => x.jenis)} pilih={pilih} ubah={setLetak} />
          <div className="tumpuk">
            <div className="rapat lembar-terbuka" key={n.id}>
              <span className="redup kecil">{namaTanggal(n)}, {JENIS_NASKAH[n.jenis].toLowerCase()}</span>
              <a className="hal-naskah" href={`#naskah-${n.id}`}>{n.hal}</a>
              <span className="redup kecil">{n.nomor ?? "Belum bernomor"}</span>
              {n.diganti && <span className="tanda mendekati">{n.diganti.pasti ? "Sudah diganti" : "Mungkin sudah diganti"}</span>}
            </div>
            <div className="penggeser">
              <button type="button" className="tombol" disabled={pilih >= tampil.length - 1} onClick={() => setLetak(pilih + 1)}>Lebih lama</button>
              <input type="range" min={0} max={tampil.length - 1} value={tampil.length - 1 - pilih} onChange={(e) => setLetak(tampil.length - 1 - Number(e.target.value))} aria-label="Geser naskah menurut waktu" aria-valuetext={`${namaTanggal(n)}, ${n.hal}`} />
              <button type="button" className="tombol" disabled={pilih <= 0} onClick={() => setLetak(pilih - 1)}>Lebih baru</button>
            </div>
          </div>
        </section>
      )}
      <section className="lembar">
        <h2>Garis waktu naskah</h2>
        <ol className="jejak jejak-naskah">
          {tampil.map((x, i) => (
            <li key={x.id} id={`naskah-${x.id}`} className={i === 0 && x.tanggal ? "sekarang" : undefined}>
              <time dateTime={x.tanggal ?? undefined}>{namaTanggal(x)}</time><span className="titik" />
              <div className="isi">
                {i === 0 && x.tanggal && <span className="posisi">Terbaru</span>}
                <span className="judul">{x.hal}</span>
                <span className="redup kecil">{[JENIS_NASKAH[x.jenis], x.asal === "keluar" && "dari Konsep", x.nomor ?? "belum bernomor", x.tanggal_surat && x.tanggal_surat !== x.tanggal && `surat ${tglPendek(x.tanggal_surat)}`, /segera/i.test(x.urgensi ?? "") && x.urgensi, x.id_nadine.length > 0 && `ID ${x.id_nadine.join(" dan ")}`].filter(Boolean).join(", ")}</span>
                {x.diganti && <span className="kecil"><span className="tanda mendekati">{x.diganti.pasti ? "Sudah diganti" : "Mungkin sudah diganti"}</span> <a href={`#naskah-${x.diganti.oleh}`}>{x.diganti.nama}</a></span>}
                {x.rujukan.length > 0 && <span className="kecil">Merujuk {x.rujukan.map((r, j) => { const t = cari.get(kunciNaskah(r, null)); return <span key={r}>{j ? ", " : ""}{t ? <a href={`#naskah-${t.id}`}>{r}</a> : r}</span>; })}</span>}
                <div className="baris alat-naskah">
                  {x.nomor && <SalinNomor nomor={x.nomor} />}
                  {ubah && <FormDialog alamat={`/api/topik/${id}/ubah-naskah`} tetap={{ naskah_id: x.id }} tombol="Ubah" gaya="tombol polos kecil" untuk={x.hal.slice(0, 80)} judul="Ubah naskah" simpan="Simpan naskah" berhasil="Naskah diperbarui." anak={(g) => <><p className="redup">{x.hal}</p><Bungkus nama="jenis" label="Jenis" galat={g}><select {...sifat("jenis", g)} defaultValue={x.jenis}>{Object.entries(JENIS_NASKAH).map(([j, t]) => <option key={j} value={j}>{t}</option>)}</select></Bungkus><Isian nama="tanggal" label="Tanggal" type="date" defaultValue={x.tanggal ?? ""} galat={g} /><div><TombolKirim alamat={`/api/topik/${id}/tarik-naskah`} isi={{ naskah_id: x.id }} nama="Keluarkan dari topik" gaya="tombol bahaya" berhasil="Naskah dikeluarkan dari topik." yakin="Naskah ini keluar dari topik. Naskah aslinya di Nadine tidak berubah, dan bisa ditempel lagi." /></div></>} />}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>
      {kurang.length > 0 && (
        <section className="lembar rapat">
          <h2 style={{ margin: 0 }}>Dirujuk, tetapi belum ada di topik ini ({kurang.length})</h2>
          <p className="redup kecil">Cari nomornya di Nadine, lalu tempel kartunya ke topik ini.</p>
          <ul className="ringkas-banyak">{kurang.map((r) => <li key={r} className="rujukan-kurang"><span>{r}</span><SalinNomor nomor={r} /></li>)}</ul>
        </section>
      )}
    </>
  );
}
