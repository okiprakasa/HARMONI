"use client";
import { useEffect, useRef, useState } from "react";
import { bacaNaskah, cocokkan, naskahDariSurat, nomorUntuk, permohonanMasuk, soalPksi, type Naskah } from "@/lib/pustaka/nadine";
import { kembali, milikTu, namaLangkah, STATUS, type Status } from "@/lib/status";
import { tglPanjang } from "@/lib/waktu";
import { Amplop3D, LayarJatuh } from "./amplop-3d";
import { Dialog } from "./dialog";
import { bacaBerkas, HanyaKomputer, JENIS_BERKAS, Tempel, urutan } from "./isi-otomatis";
import { Ikon } from "./ikon";
import { Bungkus, Galat, Isian, sifat } from "./isian";
import { kirim } from "./kirim";
import { PUNYA_NOMOR, Sebab, useBanyak, type Butir } from "./pilih-banyak";
import { DOKUMEN, NOMOR, TANGGAL } from "./status";
import { useTangkap } from "./tangkap";

type Isi = { nomor: string; tanggal: string; pos_tetap: string; alasan: string };
type Usul = { kunci: string; naskah: Naskah; berkas: string; langkah: string; isi: Isi; terisi: (keyof Isi)[]; buka: boolean; lampiran?: File; ikut: boolean; kelompok: "cocok" | "asing" | "tercatat" };
const BANTU = "Di Nadine, blok daftar naskahnya lalu salin. Satu halaman sekaligus juga boleh.";
const NAMA: Record<keyof Isi, string> = { nomor: "nomor", tanggal: "tanggal", pos_tetap: "pos tarif", alasan: "alasan" };
const KEPUTUSAN: Status[] = ["terbit", "ditolak"];

/** Status yang ditandai naskah ini. Permohonan yang masuk lewat disposisi berarti berkasnya sudah sampai di pelaksana. */
const tujuan = (n: Naskah): Status | null => n.ke ?? (permohonanMasuk(n) ? "diterima_pelaksana" : null);
const sudahTercatat = (b: Butir, n: Naskah) => { const ke = tujuan(n); return ke === b.status || (ke === "diterima_pelaksana" && !milikTu(b.status)); };
const wajib = (ke: Status): (keyof Isi)[] => [...(PUNYA_NOMOR.includes(ke) ? ["nomor" as const] : []), "tanggal", ...(ke === "terbit" ? ["pos_tetap" as const] : []), ...(ke === "ditolak" ? ["alasan" as const] : [])];

/** Memasangkan naskah dengan berkas, lalu mengusulkan langkah dan isiannya. Yang tidak pasti dikosongkan. */
function susun(naskah: Naskah, b: Butir | undefined, kunci: string, tambahan: Partial<Isi> = {}, lampiran?: File): Usul {
  const ke = tujuan(naskah), l = b?.langkah.find((x) => x.ke === ke);
  const isi: Isi = { nomor: (ke && nomorUntuk(ke, naskah.nomor)) ?? "", tanggal: naskah.tanggal ?? (ke === "diterima_pelaksana" ? naskah.tanggal_disposisi : null) ?? "", pos_tetap: "", alasan: "", ...tambahan };
  const terisi = (Object.keys(isi) as (keyof Isi)[]).filter((k) => isi[k]);
  return { kunci, naskah, berkas: b?.id ?? "", langkah: l?.nama ?? "", isi, terisi, buka: Boolean(l && wajib(l.ke).some((k) => !isi[k])), lampiran, ikut: !(ke && KEPUTUSAN.includes(ke)), kelompok: !b ? "asing" : !l && sudahTercatat(b, naskah) ? "tercatat" : "cocok" };
}
/** Kartu Nadine dan berkas suratnya sering tentang hal yang sama. Yang belakangan hanya mengisi yang masih kosong. */
function gabung(daftar: Usul[], baru: Usul): Usul[] {
  const lama = daftar.find((v) => v.berkas && v.langkah && v.berkas === baru.berkas && v.langkah === baru.langkah && !(v.lampiran && baru.lampiran));
  if (!lama) return [...daftar, baru];
  const tambah = (Object.keys(NAMA) as (keyof Isi)[]).filter((k) => !lama.isi[k] && baru.isi[k]), isi = { ...lama.isi, ...Object.fromEntries(tambah.map((k) => [k, baru.isi[k]])) };
  return daftar.map((v) => (v === lama ? { ...v, isi, terisi: [...v.terisi, ...tambah], lampiran: v.lampiran ?? baru.lampiran, buka: v.buka || tambah.length > 0 } : v));
}

/** Naskah Nadine atau berkas surat, satu atau banyak sekaligus. Yang lengkap tampil ringkas, dan hanya yang kurang yang terbuka. */
export function TempelNaskah({ butir, hariIni, sembunyi }: { butir: Butir[]; hariIni: string; sembunyi?: boolean }) {
  const b = useBanyak(butir, () => setUsul([]));
  const [usul, setUsul] = useState<Usul[]>([]), [lewat, setLewat] = useState(0), [salah, setSalah] = useState<string[]>([]), [membaca, setMembaca] = useState<string | null>(null);
  const letak = useRef<HTMLSpanElement>(null), pilihan = useRef<HTMLInputElement>(null), sesi = useRef(0), sedangBaca = useRef(-1);
  const sisa = b.buka ?? [];
  const punya = (u: Usul) => sisa.find((x) => x.id === u.berkas);
  // Berkas yang sudah tersimpan keluar dari daftar, beserta naskahnya.
  const tampil = usul.filter((u) => !u.berkas || punya(u));
  const siap = tampil.flatMap((u, i) => {
    const x = punya(u), l = x?.langkah.find((s) => s.nama === u.langkah);
    // Satu berkas hanya bisa maju satu langkah dalam sekali simpan.
    return x && l && !tampil.slice(0, i).some((v) => v.berkas === u.berkas && v.langkah) ? [{ u, x, l }] : [];
  });
  const kelompok = (k: Usul["kelompok"]) => tampil.filter((u) => u.kelompok === k), cocok = kelompok("cocok"), asing = kelompok("asing"), tercatat = kelompok("tercatat").length;
  // Hasil bacaan dihitung sebagai isian, supaya jendelanya bertanya dulu sebelum menutup.
  const ada = usul.length > 0;
  useEffect(() => { if (ada) pilihan.current?.dispatchEvent(new Event("input", { bubbles: true })); }, [ada]);

  const mulai = () => { sesi.current++; setUsul([]); setLewat(0); setSalah([]); setMembaca(null); b.mulai(); };
  const baca = (teks: string) => {
    const semua = bacaNaskah(teks, hariIni).slice(0, 100), pasangan = semua.map((n) => [n, cocokkan(n, butir) ?? undefined] as const);
    const kena = pasangan.filter(([n, x]) => x || soalPksi(n.hal));
    setLewat(semua.length - kena.length);
    setSalah(kena.length ? [] : [semua.length ? `${semua.length} naskah terbaca, tetapi tidak ada yang tentang PKSI.` : `Tidak ada naskah yang dikenali di teks itu. ${BANTU}`]);
    if (kena.length) setUsul((lama) => kena.slice(0, 50).map(([n, x], i) => susun(n, x, `${sesi.current}-${i}-${n.id_nadine ?? n.nomor}`)).reduce(gabung, lama.filter((v) => v.lampiran)));
    return kena.length > 0;
  };
  const bacaSemua = async (berkas: File[]) => {
    const kini = sesi.current, daftar = berkas.slice(0, 10), galat: string[] = berkas.length > 10 ? ["Paling banyak 10 berkas sekaligus. Sisanya belum dibaca."] : [];
    if (sedangBaca.current === kini) return;
    sedangBaca.current = kini; setSalah([]);
    for (const [i, f] of daftar.entries()) {
      setMembaca(daftar.length > 1 ? `Membaca berkas ${i + 1} dari ${daftar.length}` : "Membaca berkas");
      const j = await bacaBerkas(f, "surat");
      // Jendelanya sudah ditutup atau dimulai lagi selama berkas dibaca.
      if (kini !== sesi.current) return;
      if (!j.ok) { galat.push(`${f.name}: ${j.galat}`); continue; }
      const { nomor, tanggal, hal, pos_tetap, alasan } = j.data.isi, n = naskahDariSurat({ nomor, tanggal, hal: hal ?? f.name.replace(/\.\w+$/, "").replace(/[_.]+/g, " ") }), x = cocokkan(n, butir) ?? undefined;
      setUsul((u) => gabung(u, susun(n, x, `${kini}-${Date.now()}-${i}`, { ...(pos_tetap && n.ke === "terbit" && { pos_tetap }), ...(alasan && n.ke === "ditolak" && { alasan }) }, f)));
    }
    sedangBaca.current = -1; setMembaca(null); setSalah(galat);
  };
  const seretHalaman = useTangkap({
    // Salinan yang panjang tetapi tidak dikenali tetap membuka jendelanya, supaya sebabnya terbaca.
    tempel: (t) => { if (!bacaNaskah(t, hariIni).length && t.trim().split("\n").length < 3) return false; mulai(); baca(t); return true; },
    berkas: (f) => { mulai(); void bacaSemua(f); }, letak: () => letak.current,
  });
  const ubah = (u: Usul, isi: Partial<Usul>) => setUsul((semua) => semua.map((v) => (v.kunci === u.kunci ? { ...v, ...isi } : v)));
  const kosong = !tampil.length && !membaca;

  const lampirkan = async (berhasil: string[]) => {
    const gagal: string[] = [];
    for (const { u, x, l } of siap) {
      const jenis = DOKUMEN[l.ke];
      if (!u.lampiran || !u.ikut || !jenis || !berhasil.includes(x.id)) continue;
      const f = new FormData();
      f.set("jenis", jenis); f.set("berkas", u.lampiran);
      if (!(await kirim(`/api/permohonan/${x.id}/dokumen`, f)).ok) gagal.push(x.nama);
    }
    return gagal.length ? `Berkas suratnya belum tersimpan untuk ${gagal.join(", ")}. Unggah lagi dari halaman permohonannya.` : null;
  };
  const kartu = (u: Usul, i: number) => {
    const s = siap.find((y) => y.u === u), x = punya(u), langkah = x?.langkah.filter((l) => !kembali(l.ke, x.status)) ?? [], ke = s?.l.ke, id = `naskah-${i}`;
    const maksud = tujuan(u.naskah), kurang = ke ? wajib(ke).filter((k) => !u.isi[k].trim()) : [], gagal = s && b.gagal[s.x.id];
    const isian = (k: keyof Isi) => ({ nama: `${k}-${id}`, value: u.isi[k], onChange: (e: { target: { value: string } }) => ubah(u, { isi: { ...u.isi, [k]: e.target.value }, terisi: u.terisi.filter((t) => t !== k) }), "data-terisi": u.terisi.includes(k) ? "" : undefined, autoComplete: "off" });
    return (
      <li key={u.kunci} style={urutan(i)}>
        <details className="naskah-usul" open={u.buka || Boolean(gagal)} onToggle={(e) => ubah(u, { buka: e.currentTarget.open })}>
          <summary>
            <span className="isi-usul">
              <strong>{u.langkah || (!x ? "Belum cocok dengan berkas Anda" : maksud ? `Belum bisa: ${namaLangkah(maksud, x.status)}` : "Langkahnya belum dipilih")}</strong>
              <span>{x?.nama ?? (u.naskah.hal || u.naskah.nomor)}</span>
              {ke && <span className="redup kecil">{[u.isi.nomor, u.isi.tanggal && tglPanjang(u.isi.tanggal)].filter(Boolean).join(", ")}</span>}
            </span>
            <span className={`tanda ${gagal ? "lewat" : !s ? "biasa" : kurang.length ? "mendekati" : "selesai"}`}>{gagal ? "Belum tersimpan" : !s ? "Tidak disimpan" : kurang.length ? `Isi ${kurang.map((k) => NAMA[k]).join(", ")}` : "Lengkap"}</span>
          </summary>
          <div className="isi-naskah">
            {u.naskah.hal && <p className="kecil redup">{u.naskah.hal}{u.lampiran ? ` (${u.lampiran.name})` : ""}</p>}
            <Bungkus nama={`berkas-${id}`} label="Berkas"><select {...sifat(`berkas-${id}`)} value={u.berkas} onChange={(e) => ubah(u, { ...susun(u.naskah, sisa.find((z) => z.id === e.target.value), u.kunci, u.isi, u.lampiran), kelompok: u.kelompok, buka: true })}><option value="">Lewati naskah ini</option>{sisa.map((y) => <option key={y.id} value={y.id}>{y.nama} ({y.id_nadine})</option>)}</select></Bungkus>
            {x && !u.langkah && maksud && !sudahTercatat(x, u.naskah) && <p className="peringatan">Status berkas ini di HARMONI masih "{STATUS[x.status].nama}". Catat dulu langkah di antaranya, lalu tempel lagi.</p>}
            {!x && permohonanMasuk(u.naskah) && <p className="kecil">Permohonan ini belum ada di daftar Anda. Minta TU mendaftarkannya, atau Kasi membagikannya.</p>}
            {x && <Bungkus nama={`langkah-${id}`} label="Langkah"><select {...sifat(`langkah-${id}`)} value={u.langkah} onChange={(e) => { const l = langkah.find((y) => y.nama === e.target.value); ubah(u, { langkah: e.target.value, ikut: !(l && KEPUTUSAN.includes(l.ke)) }); }}><option value="">Belum dipilih</option>{langkah.map((l) => <option key={l.nama}>{l.nama}</option>)}</select></Bungkus>}
            {x && u.langkah && !s && <p className="peringatan">Berkas ini sudah punya satu langkah di atas. Simpan dulu, lalu tempel lagi untuk langkah berikutnya.</p>}
            {ke && (
              <>
                {PUNYA_NOMOR.includes(ke) && <Isian {...isian("nomor")} label={NOMOR[ke]!} bantu={ke === "terbit" && !u.isi.nomor ? "Tertulis di dalam keputusannya, berbeda dari nomor suratnya di Nadine. Pilih atau jatuhkan berkas PKSI supaya terisi." : undefined} />}
                <Isian {...isian("tanggal")} type="date" max={hariIni} label={TANGGAL[ke] ?? "Tanggal kejadian"} />
                {!u.isi.tanggal && u.naskah.tanggal_disposisi && <div><button type="button" className="tombol" onClick={() => ubah(u, { isi: { ...u.isi, tanggal: u.naskah.tanggal_disposisi! }, terisi: [...u.terisi, "tanggal"] })}>Pakai tanggal disposisinya, {tglPanjang(u.naskah.tanggal_disposisi)}</button></div>}
                {ke === "terbit" && <Isian {...isian("pos_tetap")} label="Pos tarif penetapan" inputMode="numeric" placeholder="8 digit" />}
                {ke === "ditolak" && <Isian {...isian("alasan")} label="Alasan penolakan" />}
                {u.lampiran && DOKUMEN[ke] && <label className="pilih"><input type="checkbox" checked={u.ikut} onChange={(e) => ubah(u, { ikut: e.target.checked })} />{KEPUTUSAN.includes(ke) ? "Simpan juga berkasnya, dan langsung buka untuk pemohon. Centang bila sudah ditandatangani." : "Simpan juga berkasnya ke dokumen permohonan"}</label>}
                <Sebab g={gagal || undefined} />
              </>
            )}
          </div>
        </details>
      </li>
    );
  };
  return (
    <>
      <LayarJatuh seret={seretHalaman} teks="Suratnya dibaca, lalu dicocokkan dengan berkas Anda." />
      <span ref={letak} hidden />
      {!sembunyi && <button type="button" className="tombol kecil-hp" onClick={mulai}><Ikon nama="surat" ukuran={20} />Tempel dari Nadine</button>}
      <Dialog buka={b.buka !== null} tutup={() => { sesi.current++; setMembaca(null); b.tutup(); }} judul="Tempel dari Nadine">
        <JatuhDiJendela terima={(f) => void bacaSemua(f)} />
        <form
          className="tumpuk" noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void b.simpan("/api/permohonan/banyak/status", { catatan: "", daftar: siap.map(({ u, x, l }) => ({ id: x.id, dari: x.status, ke: l.ke, ...u.isi })) }, (n) => `${n} berkas tersimpan dari Nadine.`, undefined, lampirkan);
          }}
        >
          <div className="kepala-tempel">
            <Amplop3D keadaan={membaca ? "membaca" : siap.length ? "selesai" : "diam"} />
            <div className="rapat">
              <h2>Tempel dari Nadine</h2>
              <p role="status">{membaca ?? (tampil.length ? [cocok.length ? `${cocok.length} naskah cocok dengan berkas Anda. Periksa, lalu simpan.` : "Belum ada naskah yang cocok dengan berkas Anda.", tercatat > 0 && `${tercatat} sudah tercatat.`, lewat > 0 && `${lewat} naskah lain dilewati.`].filter(Boolean).join(" ") : <>{BANTU}<HanyaKomputer>Bisa juga dengan Ctrl+V atau menjatuhkan berkas suratnya ke sini.</HanyaKomputer></>)}</p>
            </div>
          </div>
          <div className="baris isi-cepat">
            <Tempel nama={tampil.length ? "Tempel ulang" : "Tempel"} utama={kosong} bantu={BANTU} terbaca={baca} />
            <button type="button" className="tombol" disabled={membaca !== null} onClick={() => pilihan.current?.click()}><Ikon nama="isi" ukuran={20} />Pilih berkas surat</button>
            <input ref={pilihan} type="file" hidden multiple accept={JENIS_BERKAS} aria-label="Pilih berkas surat" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) void bacaSemua(f); }} />
          </div>
          {salah.length > 0 && <div role="alert">{salah.map((g) => <p key={g} className="galat">{g}</p>)}</div>}
          <ul className="daftar-usul">{cocok.map((u) => kartu(u, tampil.indexOf(u)))}</ul>
          {asing.length > 0 && <details className="usul-asing" open={!cocok.length || undefined}><summary>{asing.length} naskah PKSI belum cocok dengan berkas Anda</summary><ul className="daftar-usul">{asing.map((u) => kartu(u, tampil.indexOf(u)))}</ul></details>}
          <Galat galat={b.galat} />
          <div className="baris">
            {tampil.length > 0 && <button className="tombol utama" disabled={b.sibuk || !siap.length || membaca !== null}>{b.sibuk ? "Menyimpan" : `Simpan ${siap.length} berkas`}</button>}
            <button type="button" className="tombol" onClick={() => { sesi.current++; setMembaca(null); b.tutup(); }}>Tidak jadi</button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

/** Penerima berkas di dalam jendela, karena halaman di belakangnya tertutup selama jendela terbuka. */
function JatuhDiJendela({ terima }: { terima: (f: File[]) => void }) {
  const letak = useRef<HTMLSpanElement>(null), seret = useTangkap({ berkas: terima, letak: () => letak.current });
  return <><span ref={letak} hidden /><LayarJatuh seret={seret} teks="Suratnya dibaca, lalu dicocokkan dengan berkas Anda." /></>;
}
