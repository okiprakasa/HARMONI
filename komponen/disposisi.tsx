"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { bacaDisposisi, cocokNama, ringkasDisposisi } from "@/lib/pustaka/nadine";
import { tglPanjang } from "@/lib/waktu";
import { Dialog } from "./dialog";
import { Tempel } from "./isi-otomatis";
import { Galat } from "./isian";
import { useKabar } from "./kabar";
import { useKirim } from "./kirim";
import { useTangkap } from "./tangkap";

export type Pelaksana = { id: string; nama: string; seksi: string | null };
export type Disposisi = NonNullable<ReturnType<typeof ringkasDisposisi>> & { orang: Pelaksana | null };
export const BANTU_DISPOSISI = "Di Nadine, buka Tindak Lanjut Naskah Dinas, blok tabelnya, lalu salin.";

export function susunDisposisi(teks: string, pelaksana: Pelaksana[]): Disposisi | null {
  const d = ringkasDisposisi(bacaDisposisi(teks));
  return d?.disposisi ? { ...d, orang: cocokNama(d.pelaksana, pelaksana) } : null;
}
export const kirimanDisposisi = (d: Disposisi) => ({ tanggal_disposisi: d.disposisi, pelaksana_id: d.sampai ? d.orang?.id : null, tanggal_pelaksana: d.orang ? d.sampai : null });

export function RingkasDisposisi({ d }: { d: Disposisi }) {
  return (
    <>
      <dl className="data">
        {d.diterima && <><dt>Diterima</dt><dd>{tglPanjang(d.diterima)}</dd></>}
        <dt>Didisposisikan</dt><dd>{tglPanjang(d.disposisi!)}</dd>
        {d.seksi && <><dt>Seksi</dt><dd>{d.seksi}</dd></>}
        {d.pelaksana && <><dt>Pelaksana</dt><dd>{d.pelaksana}{d.sampai ? `, sejak ${tglPanjang(d.sampai)}` : ""}</dd></>}
      </dl>
      {d.pelaksana && !d.orang && <p className="peringatan">{d.pelaksana} belum punya akun pelaksana di HARMONI, jadi hanya disposisinya yang dicatat. Kasi membagikan berkasnya seperti biasa.</p>}
    </>
  );
}

/** Untuk permohonan yang sudah terdaftar: satu kali tempel menggantikan Catat disposisi, Bagikan berkas, dan Terima berkas. */
export function TempelDisposisi({ id, pelaksana }: { id: string; pelaksana: Pelaksana[] }) {
  const router = useRouter(), kabar = useKabar(), { sibuk, galat, setGalat, jalankan } = useKirim();
  const [buka, setBuka] = useState(false), [d, setD] = useState<Disposisi | null>(null), [salah, setSalah] = useState(false);
  const tombol = useRef<HTMLButtonElement>(null);
  useTangkap({ letak: () => tombol.current, tempel: (t) => { const h = susunDisposisi(t, pelaksana); if (h) { setD(h); setSalah(false); setGalat(null); setBuka(true); } return Boolean(h); } });
  return (
    <>
      <button ref={tombol} type="button" className="tombol" onClick={() => { setD(null); setSalah(false); setGalat(null); setBuka(true); }}>Tempel disposisi Nadine</button>
      <Dialog buka={buka} tutup={() => setBuka(false)} judul="Tempel disposisi Nadine">
        <div className="tumpuk">
          <h2>Tempel disposisi Nadine</h2>
          <p>{BANTU_DISPOSISI} HARMONI mencatat tanggal disposisi sampai ke pelaksananya.</p>
          <Tempel nama="Tempel" utama={!d} bantu={BANTU_DISPOSISI} terbaca={(t) => { const h = susunDisposisi(t, pelaksana); setD(h); setSalah(!h); return Boolean(h); }} />
          {salah && <p className="galat" role="alert">Tabel disposisi tidak ditemukan di teks itu. Salin seluruh tabelnya, mulai dari nama Direktorat.</p>}
          {d && <RingkasDisposisi d={d} />}
          <Galat galat={galat} />
          <div className="baris">
            {d && <button type="button" className="tombol utama" disabled={sibuk} onClick={async () => { if (await jalankan(`/api/permohonan/${id}/disposisi`, kirimanDisposisi(d))) { setBuka(false); kabar({ cap: true, teks: d.orang && d.sampai ? `Disposisi tercatat sampai ke ${d.orang.nama}.` : "Disposisi tercatat." }); router.refresh(); } }}>{sibuk ? "Menyimpan" : "Simpan disposisi"}</button>}
            <button type="button" className="tombol" onClick={() => setBuka(false)}>Tidak jadi</button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
