"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FormDialog } from "./form-dialog";
import { Bungkus, Galat, Isian, sifat } from "./isian";
import { useKabar } from "./kabar";
import { bacaForm, kirim, useKirim } from "./kirim";

const TERIMA = ".pdf,.docx,.xlsx,.jpg,.jpeg,.png";

/** Halaman memperbarui diri selama masih ada berkas yang dipindai atau dibaca. */
export function Segarkan() {
  const router = useRouter();
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) router.refresh(); }, 4000); return () => clearInterval(t); }, [router]);
  return null;
}

export function BuatLembar({ permohonan_id, gaya = "tombol" }: { permohonan_id: string; gaya?: string }) {
  const router = useRouter(), { sibuk, galat, jalankan } = useKirim();
  return <><button type="button" className={gaya} disabled={sibuk} onClick={async () => { const h = await jalankan<{ id: string }>("/api/pustaka", { permohonan_id }); if (h) router.push(`/pustaka/${h.id}/sunting`); }}>Buat lembar kajian</button><Galat galat={galat} /></>;
}

type Hasil = { nama: string; pesan: string; baik: boolean };
export function UnggahArsip({ kajian_id, maks }: { kajian_id?: string; maks: number }) {
  const router = useRouter(), kabar = useKabar(), pilihan = useRef<HTMLInputElement>(null);
  const [hasil, setHasil] = useState<Hasil[]>([]), [ke, setKe] = useState<[number, number] | null>(null), [galat, setGalat] = useState("");
  const unggah = async (f: HTMLFormElement) => {
    const berkas = Array.from(pilihan.current?.files ?? []), satu = kajian_id || bacaForm(f).cara === "satu";
    if (!berkas.length) return setGalat("Berkas belum dipilih.");
    setGalat("");
    setHasil([]);
    let tujuan = kajian_id, masuk = 0;
    for (const [i, b] of berkas.entries()) {
      setKe([i + 1, berkas.length]);
      const isi = new FormData();
      isi.set("berkas", b);
      if (satu && tujuan) isi.set("kajian_id", tujuan);
      const j = await kirim<{ kajian_id: string }>("/api/pustaka/arsip", isi);
      if (j.ok) { tujuan ??= j.data.kajian_id; masuk++; }
      setHasil((d) => [...d, { nama: b.name, pesan: j.ok ? "Tersimpan" : j.galat, baik: j.ok }]);
    }
    setKe(null);
    f.reset();
    if (masuk) kabar({ teks: `${masuk} berkas tersimpan dan sedang dibaca.` });
    router.refresh();
  };
  const gagal = hasil.filter((h) => !h.baik);
  return (
    <form className="tumpuk" onSubmit={(e) => { e.preventDefault(); void unggah(e.currentTarget); }}>
      <Bungkus nama="arsip" label="Berkas" galat={galat ? { galat, kolom: "arsip" } : null} bantu={`Bisa memilih banyak sekaligus. PDF, DOCX, XLSX, JPG, atau PNG, paling besar ${maks} MB per berkas.`}><input ref={pilihan} {...sifat("arsip", galat ? { galat, kolom: "arsip" } : null, true)} type="file" multiple accept={TERIMA} /></Bungkus>
      {!kajian_id && <div role="radiogroup" aria-label="Cara menyimpan"><label className="pilih"><input type="radio" name="cara" value="tiap" defaultChecked />Tiap berkas menjadi satu lembar kajian</label><label className="pilih"><input type="radio" name="cara" value="satu" />Semua berkas ini untuk satu lembar kajian</label></div>}
      <div><button className={kajian_id ? "tombol" : "tombol utama"} disabled={Boolean(ke)}>{ke ? `Mengunggah ${ke[0]} dari ${ke[1]}` : kajian_id ? "Tambahkan berkas" : "Unggah berkas arsip"}</button></div>
      {gagal.length > 0 && !ke && <div className="peringatan" role="alert"><p>{gagal.length} berkas tidak disimpan:</p><ul>{gagal.map((h, i) => <li key={i}>{h.nama}: {h.pesan}</li>)}</ul></div>}
    </form>
  );
}

export type ButirTag = { id: string; jenis: string; namaJenis: string; nilai: string; kutipan: string | null; asal: string };
/** Tag dicentang dulu, lalu disetujui atau dibuang bersama-sama. */
export function DaftarTag({ kajian_id, tag, sudah }: { kajian_id: string; tag: ButirTag[]; sudah?: boolean }) {
  const router = useRouter(), kabar = useKabar(), { sibuk, galat, jalankan } = useKirim();
  const [pilih, setPilih] = useState<string[]>([]);
  const ada = pilih.filter((id) => tag.some((t) => t.id === id)), jenis = [...new Set(tag.map((t) => t.namaJenis))];
  const putus = async (setuju: boolean) => {
    const h = await jalankan<{ terisi: number }>(`/api/pustaka/${kajian_id}/tag`, { ids: ada, setuju });
    if (!h) return;
    setPilih([]);
    kabar({ teks: `${ada.length} tag ${setuju ? "disetujui" : "dibuang"}.${h.terisi ? ` ${h.terisi} kolom kosong di lembar ikut terisi.` : ""}` });
    router.refresh();
  };
  return (
    <div className="tumpuk">
      {jenis.map((j) => (
        <fieldset key={j} className="tag">
          <legend>{j}</legend>
          {tag.filter((t) => t.namaJenis === j).map((t) => (
            <label key={t.id} className="pilih"><input type="checkbox" checked={ada.includes(t.id)} onChange={(e) => setPilih((d) => (e.target.checked ? [...d, t.id] : d.filter((x) => x !== t.id)))} /><span><strong>{t.nilai}</strong>{t.asal === "ai" && <span className="redup kecil"> (usulan AI lokal)</span>}{t.kutipan && <span className="redup kecil kutipan">{t.kutipan}</span>}</span></label>
          ))}
        </fieldset>
      ))}
      <Galat galat={galat} />
      <div className="baris">
        {!sudah && <button type="button" className="tombol" disabled={sibuk || !ada.length} onClick={() => void putus(true)}>Setujui{ada.length ? ` ${ada.length} tag` : ""}</button>}
        <button type="button" className="tombol" disabled={sibuk || !ada.length} onClick={() => void putus(false)}>Buang{ada.length ? ` ${ada.length} tag` : ""}</button>
        <button type="button" className="tombol polos" onClick={() => setPilih(ada.length === tag.length ? [] : tag.map((t) => t.id))}>{ada.length === tag.length ? "Kosongkan centang" : "Centang semua"}</button>
      </div>
    </div>
  );
}
export function TambahTag({ id, jenis }: { id: string; jenis: [string, string][] }) {
  return (
    <FormDialog alamat={`/api/pustaka/${id}/tag-baru`} tombol="Tambah tag" judul="Tambah tag" simpan="Simpan tag" berhasil="Tag ditambahkan." gaya="tombol polos"
      anak={(g) => <><Bungkus nama="jenis" label="Jenis"><select {...sifat("jenis")} defaultValue="istilah">{jenis.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Bungkus><Isian nama="nilai" label="Isi tag" galat={g} autoComplete="off" /></>}
    />
  );
}

const Teks = ({ nama, label, g, awal, rows = 4, bantu, kunci }: { nama: string; label: string; g: Parameters<typeof sifat>[1]; awal?: string | null; rows?: number; bantu?: string; kunci?: string }) => <Bungkus nama={nama} label={label} galat={g} bantu={bantu} kunci={kunci}><textarea {...sifat(nama, g, bantu, kunci)} rows={rows} defaultValue={awal ?? ""} /></Bungkus>;

export function UbahKeadaan({ id, hariIni, diganti, tinjau }: { id: string; hariIni: string; diganti: boolean; tinjau: boolean }) {
  const alamat = `/api/pustaka/${id}/keadaan`;
  return (
    <div className="baris">
      {tinjau ? <FormDialog alamat={alamat} tetap={{ tindakan: "selesai_tinjau" }} tombol="Selesai ditinjau" judul="Selesai ditinjau" simpan="Simpan hasil peninjauan" berhasil="Tanda perlu ditinjau dicabut." gaya="tombol polos" anak={(g) => <Teks nama="alasan" label="Hasil peninjauan" g={g} bantu="Misalnya: masih sesuai dengan ketentuan baru." />} />
        : !diganti && <FormDialog alamat={alamat} tetap={{ tindakan: "tinjau" }} tombol="Tandai perlu ditinjau" judul="Tandai perlu ditinjau" simpan="Tandai perlu ditinjau" berhasil="Kajian ditandai perlu ditinjau." gaya="tombol polos" anak={(g) => <Teks nama="alasan" label="Alasan" g={g} bantu="PMK 194/PMK.04/2016 Pasal 10 huruf a, misalnya BTKI diperbarui." />} />}
      {diganti ? <FormDialog alamat={alamat} tetap={{ tindakan: "batal_ganti" }} tombol="Cabut tanda diganti" judul="Cabut tanda diganti" simpan="Cabut tanda diganti" berhasil="Tanda diganti dicabut." gaya="tombol polos" anak={() => <p>Kajian ini kembali dianggap berlaku menurut tanggal PKSI-nya.</p>} />
        : <FormDialog alamat={alamat} tetap={{ tindakan: "ganti" }} tombol="Tandai diganti" judul="Tandai diganti" simpan="Tandai diganti" berhasil="Kajian ditandai sudah diganti." gaya="tombol polos" anak={(g) => <><Isian nama="tanggal" type="date" max={hariIni} defaultValue={hariIni} label="Tanggal penggantian atau pembatalan" galat={g} /><Teks nama="alasan" label="Alasan dan nomor penggantinya" g={g} bantu="PMK 194/PMK.04/2016 Pasal 7 atau Pasal 10 huruf c." /></>} />}
    </div>
  );
}

export function TulisRingkasan({ id, awal, ada }: { id: string; awal?: { jenis_barang: string; pos: string; alasan: string }; ada: boolean }) {
  return (
    <FormDialog alamat={`/api/pustaka/${id}/ringkasan`} tombol={ada ? "Sunting ringkasan" : "Tulis ringkasan"} judul="Ringkasan untuk PTSP" simpan="Ajukan ke Kasi" berhasil="Ringkasan diajukan dan menunggu persetujuan Kasi." gaya="tombol polos"
      anak={(g) => (
        <>
          <p className="kecil">Jangan menulis nama perusahaan, merek, kadar, atau data teknis lain. Yang tampil ke PTSP hanya tiga isian ini.</p>
          <Isian nama="jenis_barang" label="Jenis barang" defaultValue={awal?.jenis_barang} galat={g} bantu="Sebutan umum, misalnya minuman dasar berbahan susu." />
          <Isian nama="pos" kunci="pos-ringkasan" label="Pos" inputMode="numeric" defaultValue={awal?.pos} galat={g} bantu="4, 6, atau 8 digit." />
          <Teks nama="alasan" label="Alasan singkat" g={g} awal={awal?.alasan} />
        </>
      )}
    />
  );
}
export const KembalikanRingkasan = ({ id, untuk }: { id: string; untuk: string }) => <FormDialog alamat={`/api/pustaka/${id}/putuskan-ringkasan`} tetap={{ setuju: false }} tombol="Kembalikan ke pengusul" untuk={untuk} judul="Kembalikan ke pengusul" simpan="Kembalikan ke pengusul" berhasil="Ringkasan dikembalikan. Pengusul diberi tahu." gaya="tombol polos" anak={(g) => <Teks nama="alasan" label="Yang perlu diperbaiki" g={g} />} />;
export const CabutRingkasan = ({ id }: { id: string }) => <FormDialog alamat={`/api/pustaka/${id}/cabut-ringkasan`} tombol="Cabut dari PTSP" judul="Cabut dari PTSP" simpan="Cabut dari PTSP" berhasil="Ringkasan tidak lagi tampil untuk PTSP." gaya="tombol polos" anak={(g) => <Teks nama="alasan" label="Alasan" g={g} />} />;
export const UbahJenis = ({ id, dokumen_id, kini, untuk }: { id: string; dokumen_id: string; kini: string; untuk: string }) => (
  <FormDialog alamat={`/api/pustaka/${id}/jenis-berkas`} tetap={{ dokumen_id }} tombol="Ubah jenis" untuk={untuk} judul="Ubah jenis berkas" simpan="Simpan jenis berkas" berhasil="Jenis berkas tersimpan." gaya="tombol polos"
    anak={(g) => <Bungkus nama="jenis" kunci={`jenis-${dokumen_id}`} label="Jenis berkas" galat={g}><select {...sifat("jenis", g, false, `jenis-${dokumen_id}`)} defaultValue={kini}><option value="nota_pengantar">Nota pengantar kajian</option><option value="shpib">SHPIB</option><option value="pksi">PKSI</option><option value="arsip">Berkas arsip lain</option></select></Bungkus>}
  />
);
export const TarikKajian = ({ id }: { id: string }) => <FormDialog alamat={`/api/pustaka/${id}/tarik`} tombol="Tarik lembar ini" judul="Tarik lembar ini" simpan="Tarik lembar ini" berhasil="Lembar ditarik dari pustaka." gaya="tombol polos" anak={(g) => <><p>Gunakan ini bila lembarnya salah buat. Lembar dan berkasnya tidak tampil lagi, tetapi tetap tersimpan.</p><Teks nama="alasan" label="Alasan" g={g} /></>} />;

type Rujukan = { id: string; jenis: string; judul: string; penulis: string; tahun: number | null; nomor: string | null; tautan: string | null; diakses: string | null; ringkasan: string; pos: string | null };
export function FormRujukan({ awal, jenis, hariIni, kajian_id, gaya = "tombol polos" }: { awal?: Rujukan; jenis: [string, string][]; hariIni: string; kajian_id?: string; gaya?: string }) {
  return (
    <FormDialog alamat={awal ? `/api/pustaka/rujukan/${awal.id}` : "/api/pustaka/rujukan"} cara={awal ? "PUT" : "POST"} tetap={{ kajian_id }} tombol={awal ? "Sunting" : "Tambah rujukan"} untuk={awal?.judul} judul={awal ? "Sunting rujukan" : "Rujukan baru"} simpan="Simpan rujukan" berhasil="Rujukan tersimpan." gaya={gaya}
      anak={(g) => (
        <>
          <Bungkus nama="jenis" label="Jenis"><select {...sifat("jenis")} defaultValue={awal?.jenis ?? "ruling"}>{jenis.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Bungkus>
          <Isian nama="judul" label="Judul" defaultValue={awal?.judul} galat={g} /><Isian nama="penulis" label="Penulis atau lembaga" defaultValue={awal?.penulis} galat={g} />
          <div className="kisi"><Isian nama="tahun" label="Tahun" inputMode="numeric" defaultValue={awal?.tahun ?? ""} galat={g} /><Isian nama="pos" kunci="pos-rujukan" label="Pos terkait" inputMode="numeric" defaultValue={awal?.pos ?? ""} galat={g} /></div>
          <Isian nama="nomor" label="Nomor atau DOI" defaultValue={awal?.nomor ?? ""} galat={g} />
          <Isian nama="tautan" type="url" label="Tautan" defaultValue={awal?.tautan ?? ""} galat={g} /><Isian nama="diakses" type="date" max={hariIni} label="Tanggal diakses" defaultValue={awal?.diakses ?? ""} galat={g} />
          <Teks nama="ringkasan" label="Ringkasan dengan kata sendiri" g={g} awal={awal?.ringkasan} rows={5} bantu="Jangan menyalin isi jurnal atau buku. Cukup inti dan kaitannya dengan klasifikasi." />
        </>
      )}
    />
  );
}
export const PasangRujukan = ({ id, pilihan }: { id: string; pilihan: [string, string][] }) => <FormDialog alamat={`/api/pustaka/${id}/rujukan`} tetap={{ pasang: true }} tombol="Pakai rujukan yang ada" judul="Pakai rujukan yang ada" simpan="Pasang rujukan" berhasil="Rujukan terpasang." gaya="tombol polos" anak={(g) => <Bungkus nama="rujukan_id" label="Rujukan" galat={g}><select {...sifat("rujukan_id", g)} defaultValue=""><option value="" disabled>Pilih rujukan</option>{pilihan.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Bungkus>} />;
export function FormCatatan({ awal, kajian_id, gaya = "tombol polos" }: { awal?: { id: string; judul: string; isi: string; pos: string | null }; kajian_id?: string; gaya?: string }) {
  return (
    <FormDialog alamat={awal ? `/api/pustaka/catatan/${awal.id}` : "/api/pustaka/catatan"} cara={awal ? "PUT" : "POST"} tetap={{ kajian_id }} tombol={awal ? "Sunting" : "Tulis catatan"} untuk={awal?.judul} judul={awal ? "Sunting catatan" : "Catatan pembelajaran"} simpan="Simpan catatan" berhasil="Catatan tersimpan." gaya={gaya}
      anak={(g) => <><Isian nama="judul" label="Judul" defaultValue={awal?.judul} galat={g} /><Teks nama="isi" kunci="isi-catatan" label="Isi catatan" g={g} awal={awal?.isi} rows={7} /><Isian nama="pos" kunci="pos-catatan" label="Pos terkait (boleh kosong)" inputMode="numeric" defaultValue={awal?.pos ?? ""} galat={g} /></>}
    />
  );
}
export function FormPadanan({ awal }: { awal?: { id: string; jenis: string; istilah: string; padanan: string[] } }) {
  return (
    <FormDialog alamat={awal ? `/api/pustaka/padanan/${awal.id}` : "/api/pustaka/padanan"} cara={awal ? "PUT" : "POST"} tombol={awal ? "Sunting" : "Tambah istilah"} untuk={awal?.istilah} judul={awal ? "Sunting padanan" : "Istilah baru"} simpan="Simpan padanan" berhasil="Padanan tersimpan. Pencarian sedang disusun ulang." gaya={awal ? "tombol polos" : "tombol utama"}
      anak={(g) => <><Isian nama="istilah" label="Istilah baku" defaultValue={awal?.istilah} galat={g} /><Bungkus nama="jenis" label="Jenis"><select {...sifat("jenis")} defaultValue={awal?.jenis ?? "komposisi"}><option value="komposisi">Komposisi</option><option value="fungsi">Fungsi</option><option value="bentuk">Bentuk</option><option value="umum">Umum</option></select></Bungkus><Teks nama="padanan" label="Kata lain yang artinya sama" g={g} awal={awal?.padanan.join(", ")} bantu="Pisahkan dengan koma. Contoh: skim milk, SMP." /></>}
    />
  );
}

type Kena = { diterapkan: boolean; tanpaPos: number; kajian: { id: string; nama: string; pos: string | null; nomor: string | null; pasti: boolean }[] };
/** Daftarnya dilihat dulu, baru ditandai. */
export function FormTinjau({ bukaLembar }: { bukaLembar: boolean }) {
  const { sibuk, galat, jalankan } = useKirim(), kabar = useKabar(), form = useRef<HTMLFormElement>(null), [hasil, setHasil] = useState<Kena | null>(null);
  const jalan = async (terapkan: boolean) => {
    const h = await jalankan<Kena>("/api/pustaka/tinjau", { ...bacaForm(form.current!), terapkan, sidik: hasil?.kajian.length });
    if (!h) return;
    setHasil(h);
    if (h.diterapkan) { form.current!.reset(); kabar({ teks: `${h.kajian.length} kajian ditandai perlu ditinjau.` }); }
  };
  const siap = hasil && !hasil.diterapkan && hasil.kajian.length > 0;
  return (
    <>
      <form ref={form} className="lembar tumpuk" noValidate onChange={() => setHasil(null)} onSubmit={(e) => { e.preventDefault(); void jalan(false); }}>
        <Teks nama="pos" label="Bab atau pos yang berubah" g={galat} rows={3} bantu="Pisahkan dengan koma atau baris baru. Contoh: 1901, 2106.90, 39." />
        <Teks nama="alasan" label="Alasan" g={galat} rows={3} bantu="Misalnya nomor dan tanggal peraturan yang mengubah BTKI." />
        <Galat galat={galat} />
        <div className="baris"><button className={siap ? "tombol" : "tombol utama"} disabled={sibuk}>Lihat kajian yang terkena</button>{siap && <button type="button" className="tombol utama" disabled={sibuk} onClick={() => void jalan(true)}>Tandai {hasil.kajian.length} kajian</button>}</div>
      </form>
      {hasil && <section className="lembar" aria-live="polite"><h2>{hasil.diterapkan ? `${hasil.kajian.length} kajian sudah ditandai` : hasil.kajian.length ? `${hasil.kajian.length} kajian akan ditandai` : "Tidak ada kajian yang terkena"}</h2><ul className="polosan">{hasil.kajian.map((x) => <li key={x.id}>{bukaLembar ? <Link href={`/pustaka/${x.id}`} prefetch={false}>{x.nama}</Link> : x.nama}<div className="redup kecil">{[x.pos, x.nomor].filter(Boolean).join(", ")}{!x.pasti && ". Posnya baru tercatat sebagian, jadi ikut ditampilkan"}</div></li>)}</ul>{hasil.tanpaPos > 0 && <p className="redup kecil" style={{ marginTop: 12 }}>{hasil.tanpaPos} lembar lain belum punya pos, jadi tidak bisa ikut diperiksa.</p>}</section>}
    </>
  );
}
