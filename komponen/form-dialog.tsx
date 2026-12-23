"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Dialog } from "./dialog";
import { Galat } from "./isian";
import { useKabar } from "./kabar";
import { bacaForm, useKirim, type GalatKirim } from "./kirim";

/** Tombol yang membuka satu dialog berisi formulir pendek. */
export function FormDialog({ alamat, cara, tombol, judul, simpan, berhasil, tetap, anak, gaya = "tombol", berkas, untuk, lanjut }: {
  alamat: string; cara?: string; tombol: string; judul: string; simpan: string; berhasil: string; tetap?: Record<string, unknown>;
  anak?: (g: GalatKirim | null) => ReactNode; gaya?: string; berkas?: boolean; untuk?: string; lanjut?: string;
}) {
  const [buka, setBuka] = useState(false);
  const router = useRouter();
  const kabar = useKabar();
  const { sibuk, galat, setGalat, jalankan } = useKirim();
  const [ke, setKe] = useState("");
  // Satu berkas satu kiriman. Yang sudah terunggah dikeluarkan dari pilihan, supaya percobaan ulang tidak mengirim dua kali.
  const kirimBerkas = async (f: HTMLFormElement) => {
    const isi = new FormData(f), pilihan = f.elements.namedItem("berkas") as HTMLInputElement;
    const semua = isi.getAll("berkas") as File[];
    for (const [i, b] of semua.entries()) {
      isi.set("berkas", b);
      if (semua.length > 1) setKe(`Mengunggah ${i + 1} dari ${semua.length}`);
      const j = await jalankan(alamat, isi, cara);
      if (j) continue;
      setKe("");
      if (i) {
        const sisa = new DataTransfer();
        semua.slice(i).forEach((x) => sisa.items.add(x));
        pilihan.files = sisa.files;
        router.refresh();
      }
      if (semua.length > 1) setGalat((g) => g && { ...g, galat: `${b.name}: ${g.galat}${i ? ` ${i} berkas sebelumnya sudah terunggah.` : ""}` });
      return;
    }
    setKe("");
    setBuka(false);
    kabar({ teks: berhasil });
    router.refresh();
  };
  return (
    <>
      <button type="button" className={gaya} aria-label={untuk && `${tombol}, ${untuk}`} onClick={() => { setGalat(null); setBuka(true); }}>{tombol}</button>
      <Dialog buka={buka} tutup={() => setBuka(false)} judul={judul}>
        <form
          className="tumpuk" noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (berkas) return kirimBerkas(f);
            const h = await jalankan(alamat, { ...tetap, ...bacaForm(f) }, cara);
            if (h) { setBuka(false); kabar({ teks: berhasil }); if (lanjut) router.push(lanjut); router.refresh(); }
          }}
        >
          <h2>{judul}</h2>
          {anak?.(galat)}
          <Galat galat={galat} />
          {berkas && <span className="sr" aria-live="polite">{ke}</span>}
          <div className="baris">
            <button className="tombol utama" disabled={sibuk || Boolean(ke)}>{ke || (sibuk ? (berkas ? "Mengunggah" : "Menyimpan") : simpan)}</button>
            <button type="button" className="tombol" onClick={() => setBuka(false)}>Tidak jadi</button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

/** Satu tombol, satu tindakan, tanpa isian. Tindakan yang sulit dibatalkan ditanyakan dulu. */
export function TombolKirim({ alamat, cara, isi = {}, nama, berhasil, gaya = "tombol polos", yakin, untuk, lanjut }: { alamat: string; cara?: string; isi?: unknown; nama: string; berhasil: string; gaya?: string; yakin?: string; untuk?: string; lanjut?: string }) {
  const router = useRouter();
  const kabar = useKabar();
  const [tanya, setTanya] = useState(false);
  const { sibuk, jalankan, galat, setGalat } = useKirim();
  const kerjakan = async () => {
    if (!(await jalankan(alamat, isi, cara))) return;
    setTanya(false);
    kabar({ teks: berhasil });
    if (lanjut) router.push(lanjut);
    router.refresh();
  };
  return (
    <>
      <button type="button" className={gaya} disabled={sibuk} aria-label={untuk && `${nama}, ${untuk}`} onClick={() => { setGalat(null); if (yakin) setTanya(true); else void kerjakan(); }}>{nama}</button>
      {!tanya && <Galat galat={galat} />}
      {yakin && <Yakin buka={tanya} tutup={() => setTanya(false)} judul={nama} tanya={yakin} sibuk={sibuk} kerjakan={kerjakan}><Galat galat={galat} /></Yakin>}
    </>
  );
}

export function Yakin({ buka, tutup, judul, tanya, sibuk, kerjakan, children }: { buka: boolean; tutup: () => void; judul: string; tanya: string; sibuk: boolean; kerjakan: () => void; children?: ReactNode }) {
  return (
    <Dialog buka={buka} tutup={tutup} judul={judul}>
      <div className="tumpuk">
        <h2>{judul}</h2>
        <p>{tanya}</p>
        {children}
        <div className="baris"><button type="button" className="tombol utama" disabled={sibuk} onClick={kerjakan}>{judul}</button><button type="button" className="tombol" onClick={tutup}>Tidak jadi</button></div>
      </div>
    </Dialog>
  );
}
