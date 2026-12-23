"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Dialog } from "./dialog";
import { Galat } from "./isian";
import { useKabar } from "./kabar";
import { bacaForm, useKirim, type GalatKirim } from "./kirim";

/** Tombol yang membuka satu dialog berisi formulir pendek. */
export function FormDialog({ alamat, cara, tombol, judul, simpan, berhasil, tetap, anak, gaya = "tombol", berkas }: {
  alamat: string; cara?: string; tombol: string; judul: string; simpan: string; berhasil: string; tetap?: Record<string, unknown>;
  anak?: (g: GalatKirim | null) => ReactNode; gaya?: string; berkas?: boolean;
}) {
  const [buka, setBuka] = useState(false);
  const router = useRouter();
  const kabar = useKabar();
  const { sibuk, galat, setGalat, jalankan } = useKirim();
  return (
    <>
      <button type="button" className={gaya} onClick={() => { setGalat(null); setBuka(true); }}>{tombol}</button>
      <Dialog buka={buka} tutup={() => setBuka(false)} judul={judul}>
        <form
          className="tumpuk" noValidate
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            const h = await jalankan(alamat, berkas ? new FormData(f) : { ...tetap, ...bacaForm(f) }, cara);
            if (h) { setBuka(false); kabar({ teks: berhasil }); router.refresh(); }
          }}
        >
          <h2>{judul}</h2>
          {anak?.(galat)}
          <Galat galat={galat} />
          <div className="baris">
            <button className="tombol utama" disabled={sibuk}>{sibuk ? "Menyimpan" : simpan}</button>
            <button type="button" className="tombol" onClick={() => setBuka(false)}>Tutup</button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

/** Satu tombol, satu tindakan, tanpa isian. */
export function TombolKirim({ alamat, cara, isi = {}, nama, berhasil, gaya = "tombol polos", yakin }: { alamat: string; cara?: string; isi?: unknown; nama: string; berhasil: string; gaya?: string; yakin?: string }) {
  const router = useRouter();
  const kabar = useKabar();
  const { sibuk, jalankan, galat } = useKirim();
  return (
    <>
      <button type="button" className={gaya} disabled={sibuk} onClick={async () => { if (yakin && !confirm(yakin)) return; if (await jalankan(alamat, isi, cara)) { kabar({ teks: berhasil }); router.refresh(); } }}>{nama}</button>
      <Galat galat={galat} />
    </>
  );
}
