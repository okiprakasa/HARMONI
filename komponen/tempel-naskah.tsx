"use client";
import { useState } from "react";
import { bacaNaskah, cocokkan, type Naskah } from "@/lib/pustaka/nadine";
import { kembali } from "@/lib/status";
import { Dialog } from "./dialog";
import { Tempel } from "./isi-otomatis";
import { Ikon } from "./ikon";
import { Galat, Isian } from "./isian";
import { PUNYA_NOMOR, Sebab, useBanyak, type Butir } from "./pilih-banyak";
import { NOMOR, TANGGAL } from "./status";

type Usul = { naskah: Naskah; berkas: string; langkah: string };
const BANTU = "Di Nadine, blok kartu naskahnya dari nomor sampai ID, lalu salin. Beberapa kartu boleh sekaligus.";

/** Langkah yang boleh diambil berkas ini, didahulukan yang sesuai dengan hal naskahnya. */
const sesuai = (b: Butir | undefined, n: Naskah) => b?.langkah.find((l) => l.ke === n.ke)?.nama ?? "";

/** Beberapa naskah Nadine sekaligus: berkas, langkah, nomor, dan tanggalnya diusulkan, pelaksana tinggal memeriksa. */
export function TempelNaskah({ butir, hariIni }: { butir: Butir[]; hariIni: string }) {
  const b = useBanyak(butir, () => setUsul([]));
  const [usul, setUsul] = useState<Usul[]>([]), [salah, setSalah] = useState(false);
  const sisa = b.buka ?? [];
  const tampil = usul.filter((u) => !u.berkas || sisa.some((x) => x.id === u.berkas));
  const siap = tampil.flatMap((u, i) => {
    const x = sisa.find((s) => s.id === u.berkas), l = x?.langkah.find((s) => s.nama === u.langkah);
    // Satu berkas hanya bisa maju satu langkah dalam sekali simpan.
    return x && l && !tampil.slice(0, i).some((v) => v.berkas === u.berkas && v.langkah) ? [{ u, x, l }] : [];
  });
  const baca = (teks: string) => {
    const n = bacaNaskah(teks).slice(0, 50);
    setSalah(!n.length);
    setUsul(n.map((naskah) => { const x = cocokkan(naskah, butir); return { naskah, berkas: x?.id ?? "", langkah: sesuai(x ?? undefined, naskah) }; }));
    return n.length > 0;
  };
  const ubah = (u: Usul, isi: Partial<Usul>) => setUsul((semua) => semua.map((v) => (v === u ? { ...v, ...isi } : v)));
  return (
    <>
      <button type="button" className="tombol kecil-hp" onClick={() => { setUsul([]); setSalah(false); b.mulai(); }}><Ikon nama="surat" ukuran={20} />Tempel dari Nadine</button>
      <Dialog buka={b.buka !== null} tutup={b.tutup} judul="Tempel dari Nadine">
        <form
          className="tumpuk" noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void b.simpan("/api/permohonan/banyak/status", {
              catatan: "", daftar: siap.map(({ x, l }) => { const nilai = (n: string) => String(f.get(`${n}-${x.id}`) ?? ""); return { id: x.id, dari: x.status, ke: l.ke, tanggal: nilai("tanggal"), nomor: nilai("nomor"), pos_tetap: nilai("pos_tetap"), alasan: nilai("alasan") }; }),
            }, (n) => `${n} berkas tersimpan dari Nadine.`);
          }}
        >
          <h2>Tempel dari Nadine</h2>
          <p>{tampil.length ? "Periksa berkas, langkah, nomor, dan tanggalnya sebelum disimpan." : BANTU}</p>
          <Tempel nama={tampil.length ? "Tempel ulang" : "Tempel"} utama={!tampil.length} bantu={BANTU} terbaca={baca} />
          {salah && <p className="galat" role="alert">Tidak ada naskah yang dikenali di teks itu. {BANTU}</p>}
          <ul className="ringkas-banyak">
            {tampil.map((u, i) => {
              const s = siap.find((y) => y.u === u), x = sisa.find((y) => y.id === u.berkas), pilihan = x?.langkah.filter((l) => !kembali(l.ke, x.status)) ?? [];
              return (
                <li key={`${i}-${u.naskah.nomor}-${u.naskah.id_nadine}`} className="bernomor">
                  <span className="kecil redup">{u.naskah.hal || u.naskah.nomor}</span>
                  <div className="isian"><label htmlFor={`berkas-${i}`}>Berkas</label><select id={`berkas-${i}`} value={u.berkas} onChange={(e) => { const y = sisa.find((z) => z.id === e.target.value); ubah(u, { berkas: e.target.value, langkah: sesuai(y, u.naskah) }); }}><option value="">Lewati naskah ini</option>{sisa.map((y) => <option key={y.id} value={y.id}>{y.nama} ({y.id_nadine})</option>)}</select></div>
                  {x && <div className="isian"><label htmlFor={`langkah-${i}`}>Langkah</label><select id={`langkah-${i}`} value={u.langkah} onChange={(e) => ubah(u, { langkah: e.target.value })}><option value="">Belum dipilih</option>{pilihan.map((l) => <option key={l.nama}>{l.nama}</option>)}</select></div>}
                  {x && u.langkah && !s && <p className="peringatan">Berkas ini sudah punya satu langkah di atas. Simpan dulu, lalu tempel lagi untuk langkah berikutnya.</p>}
                  {s && (
                    <>
                      {PUNYA_NOMOR.includes(s.l.ke) && <Isian nama={`nomor-${s.x.id}`} label={NOMOR[s.l.ke]!} defaultValue={u.naskah.nomor ?? ""} autoComplete="off" />}
                      <Isian nama={`tanggal-${s.x.id}`} type="date" max={hariIni} label={TANGGAL[s.l.ke] ?? "Tanggal kejadian"} defaultValue={u.naskah.tanggal ?? ""} />
                      {s.l.ke === "terbit" && <Isian nama={`pos_tetap-${s.x.id}`} label="Pos tarif penetapan" inputMode="numeric" placeholder="8 digit" autoComplete="off" />}
                      {s.l.ke === "ditolak" && <Isian nama={`alasan-${s.x.id}`} label="Alasan penolakan" autoComplete="off" />}
                      <Sebab g={b.gagal[s.x.id]} />
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          <Galat galat={b.galat} />
          <div className="baris">
            {tampil.length > 0 && <button className="tombol utama" disabled={b.sibuk || !siap.length}>{b.sibuk ? "Menyimpan" : `Simpan ${siap.length} berkas`}</button>}
            <button type="button" className="tombol" onClick={b.tutup}>Tidak jadi</button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
