"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo, useState, useTransition, type ReactNode } from "react";
import { kembali, type Status } from "@/lib/status";
import { Dialog } from "./dialog";
import { Ikon } from "./ikon";
import { Bungkus, Galat, Isian, sifat } from "./isian";
import { useKabar } from "./kabar";
import { kirim, useKirim, type GalatKirim } from "./kirim";
import { NOMOR, TANGGAL, type Langkah } from "./status";
import { TempelNaskah } from "./tempel-naskah";

export type Butir = { id: string; nama: string; perusahaan: string; id_nadine: string; diterima: string; status: Status; langkah: Langkah[]; bisaDibagi: boolean };
type Orang = { id: string; nama: string; aktif: number };
type Hasil = { berhasil: string[]; gagal: { id: string; galat: string; kolom?: string }[] };
const Konteks = createContext<{ aktif: boolean; pilih: Set<string>; ubah: (id: string) => void } | null>(null);

/** Memilih beberapa berkas lalu mengerjakannya sekali jalan. Tanpa ini, daftar tetap bekerja seperti biasa. */
export function PilihBanyak({ butir, pelaksana, hariIni, children }: { butir: Butir[]; pelaksana: Orang[]; hariIni: string; children: ReactNode }) {
  const [aktif, setAktif] = useState(false), [pilih, setPilih] = useState<Set<string>>(new Set());
  const ubah = (id: string) => setPilih((p) => { const b = new Set(p); if (!b.delete(id)) b.add(id); return b; });
  const terpilih = butir.filter((b) => pilih.has(b.id));
  const selesai = () => { setPilih(new Set()); setAktif(false); };
  return (
    <Konteks value={{ aktif, pilih, ubah }}>
      {butir.length > 0 && (
        <div className="baris alat-daftar">
          <TempelNaskah butir={butir} hariIni={hariIni} sembunyi={aktif} />
          {butir.length > 1 && <button type="button" className="tombol kecil-hp" aria-pressed={aktif} onClick={() => (aktif ? selesai() : setAktif(true))}><Ikon nama="pilih" ukuran={20} />{aktif ? "Selesai memilih" : "Pilih beberapa"}</button>}
          {aktif && <button type="button" className="tombol polos" onClick={() => setPilih(terpilih.length === butir.length ? new Set() : new Set(butir.map((b) => b.id)))}>{terpilih.length === butir.length ? "Kosongkan pilihan" : `Pilih semua (${butir.length})`}</button>}
        </div>
      )}
      <div className={aktif ? "tumpuk sedang-memilih" : "tumpuk"}>{children}</div>
      {aktif && (
        <div className="bilah-pilihan" role="region" aria-label="Tindakan untuk berkas terpilih">
          <span aria-live="polite"><strong>{terpilih.length}</strong> dipilih</span>
          <div className="baris">
            {pelaksana.length > 0 && <BagikanBanyak isi={terpilih.filter((b) => b.bisaDibagi)} pelaksana={pelaksana} selesai={selesai} />}
            <StatusBanyak isi={terpilih} hariIni={hariIni} selesai={selesai} />
          </div>
        </div>
      )}
    </Konteks>
  );
}

export function Centang({ id, nama }: { id: string; nama: string }) {
  const k = useContext(Konteks);
  if (!k?.aktif) return null;
  return <label className="centang"><input type="checkbox" checked={k.pilih.has(id)} onChange={() => k.ubah(id)} /><span className="sr">Pilih {nama}</span></label>;
}

/** Berkas yang gagal tetap terbuka beserta sebabnya. Yang sudah tersimpan keluar dari daftar, jadi tidak terkirim dua kali. */
export function useBanyak(isi: Butir[], selesai: () => void) {
  const router = useRouter(), kabar = useKabar();
  const k = useKirim(), [melampirkan, setMelampirkan] = useState(false), [menunggu, perbarui] = useTransition();
  const [buka, setBuka] = useState<Butir[] | null>(null), [gagal, setGagal] = useState<Record<string, GalatKirim>>({});
  const simpan = async (alamat: string, data: object, teks: (n: number) => string, urungkan?: Status, lampirkan?: (berhasil: string[]) => Promise<string | null>) => {
    const h = await k.jalankan<Hasil>(alamat, data);
    if (!h) return;
    setMelampirkan(true);
    const kurang = await lampirkan?.(h.berhasil);
    setMelampirkan(false);
    if (h.berhasil.length) kabar({
      cap: !kurang, teks: [teks(h.berhasil.length), kurang].filter(Boolean).join(" "),
      aksi: urungkan && { nama: "Urungkan", kerjakan: async () => {
        const j = await Promise.all(h.berhasil.map((id) => kirim(`/api/permohonan/${id}/urungkan`, { dari: urungkan })));
        const batal = j.filter((x) => x.ok).length;
        kabar({ teks: batal === j.length ? `${batal} berkas kembali ke status semula.` : `${batal} dari ${j.length} berkas kembali ke status semula. Periksa sisanya satu per satu.` });
        router.refresh();
      } },
    });
    // Jendela baru menutup bersama daftar yang sudah diperbarui. Kalau lebih dulu, simpanan berikutnya memakai status lama dan ditolak.
    perbarui(() => {
      router.refresh();
      setGagal(Object.fromEntries(h.gagal.map((g) => [g.id, g])));
      if (h.gagal.length) setBuka((b) => b!.filter((x) => h.gagal.some((g) => g.id === x.id)));
      else { setBuka(null); selesai(); }
    });
  };
  return { ...k, sibuk: k.sibuk || menunggu || melampirkan, buka, gagal, simpan, mulai: () => { k.setGalat(null); setGagal({}); setBuka(isi); }, tutup: () => setBuka(null) };
}
export const Sebab = ({ g }: { g?: GalatKirim }) => (g ? <span className="galat" role="alert">{g.galat}</span> : null);

function BagikanBanyak({ isi, pelaksana, selesai }: { isi: Butir[]; pelaksana: Orang[]; selesai: () => void }) {
  const b = useBanyak(isi, selesai);
  const [cara, setCara] = useState("rata");
  const daftar = b.buka ?? [];
  // Setiap berkas diberikan kepada yang bebannya paling ringan saat itu.
  const tujuan = useMemo(() => {
    const beban = pelaksana.map((p) => ({ ...p }));
    return new Map(daftar.map((x) => { const p = cara === "rata" ? beban.reduce((a, c) => (c.aktif < a.aktif ? c : a)) : beban.find((c) => c.id === cara)!; p.aktif++; return [x.id, p] as const; }));
  }, [cara, daftar, pelaksana]);
  return (
    <>
      <button type="button" className="tombol" disabled={!isi.length} onClick={b.mulai}>Bagikan{isi.length ? ` ${isi.length} berkas` : ""}</button>
      <Dialog buka={b.buka !== null} tutup={b.tutup} judul="Bagikan beberapa berkas">
        <form className="tumpuk" noValidate onSubmit={(e) => { e.preventDefault(); void b.simpan("/api/permohonan/banyak/bagikan", { daftar: daftar.map((x) => ({ id: x.id, pelaksana_id: tujuan.get(x.id)!.id })) }, (n) => `${n} berkas sudah dibagikan.`); }}>
          <h2>Bagikan {daftar.length} berkas</h2>
          <Bungkus nama="cara" label="Dibagikan kepada" bantu="Angka menunjukkan berkas yang sedang dikerjakan.">
            <select {...sifat("cara", null, true)} value={cara} onChange={(e) => setCara(e.target.value)}><option value="rata">Bagi rata ke semua pelaksana</option>{pelaksana.map((p) => <option key={p.id} value={p.id}>{p.nama} ({p.aktif})</option>)}</select>
          </Bungkus>
          <ul className="ringkas-banyak">{daftar.map((x) => <li key={x.id}><span>{x.nama}<span className="redup kecil"> {x.id_nadine}</span></span><strong>{tujuan.get(x.id)?.nama}</strong><Sebab g={b.gagal[x.id]} /></li>)}</ul>
          <Galat galat={b.galat} />
          <div className="baris"><button className="tombol utama" disabled={b.sibuk}>{b.sibuk ? "Menyimpan" : `Bagikan ${daftar.length} berkas`}</button><button type="button" className="tombol" onClick={b.tutup}>Tidak jadi</button></div>
        </form>
      </Dialog>
    </>
  );
}

export const PUNYA_NOMOR: Status[] = ["permintaan_data", "uji_lab", "hasil_lab", "terbit", "ditolak"];
function StatusBanyak({ isi, hariIni, selesai }: { isi: Butir[]; hariIni: string; selesai: () => void }) {
  const b = useBanyak(isi, selesai);
  const [pilihan, setPilihan] = useState("");
  const daftar = b.buka ?? [];
  // Nama langkahnya ikut dibedakan, karena "Mulai penyusunan kajian" dan "Kembalikan" menuju status yang sama.
  const langkah = new Map<string, { l: Langkah; untuk: Butir[] }>();
  for (const x of daftar) for (const l of x.langkah) (langkah.get(l.nama) ?? langkah.set(l.nama, { l, untuk: [] }).get(l.nama)!).untuk.push(x);
  const urut = [...langkah.values()].sort((a, c) => c.untuk.length - a.untuk.length);
  const kini = langkah.get(pilihan) ?? urut[0];
  const ke = kini?.l.ke, untuk = kini?.untuk ?? [], bernomor = Boolean(ke && PUNYA_NOMOR.includes(ke));
  const balik = Boolean(ke && untuk.some((x) => kembali(ke, x.status))), dataLengkap = ke === "pemeriksaan_awal" && untuk.some((x) => x.status === "permintaan_data");
  return (
    <>
      <button type="button" className="tombol utama" disabled={!isi.some((x) => x.langkah.length)} onClick={() => { setPilihan(""); b.mulai(); }}>Pindahkan status</button>
      <Dialog buka={b.buka !== null} tutup={b.tutup} judul="Pindahkan status beberapa berkas">
        <form
          className="tumpuk" noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget), nilai = (n: string) => String(f.get(n) ?? "");
            void b.simpan("/api/permohonan/banyak/status", {
              catatan: nilai("catatan"),
              daftar: untuk.map((x) => ({ id: x.id, dari: x.status, ke, tanggal: nilai("tanggal"), nomor: nilai(`nomor-${x.id}`), pos_tetap: nilai(`pos_tetap-${x.id}`), alasan: nilai(`alasan-${x.id}`) })),
            }, (n) => `${n} berkas tersimpan: ${kini!.l.nama}.`, ke);
          }}
        >
          <h2>Pindahkan status</h2>
          <fieldset><legend>Langkah berikutnya</legend>
            <div className="pilihan-langkah">{urut.map(({ l, untuk: u }) => <label key={l.nama} className="pilih"><input type="radio" name="langkah" checked={l.nama === kini?.l.nama} onChange={() => setPilihan(l.nama)} /><span>{l.nama}</span><span className="redup kecil">{u.length} berkas</span></label>)}</div>
          </fieldset>
          {ke && (
            <>
              {untuk.length < daftar.length && <p className="peringatan">{daftar.length - untuk.length} berkas lain belum bisa ke langkah ini, jadi tidak ikut diubah.</p>}
              <Isian nama="tanggal" type="date" label={dataLengkap ? "Tanggal data lengkap diterima" : TANGGAL[ke] ?? "Tanggal kejadian"} defaultValue={hariIni} max={hariIni} galat={b.galat} bantu="Dipakai untuk semua berkas di bawah." />
              <ul className="ringkas-banyak">
                {untuk.map((x) => (
                  <li key={`${x.id}-${ke}`} className={bernomor ? "bernomor" : undefined}>
                    <span>{x.nama}<span className="redup kecil"> {x.id_nadine}</span></span>
                    {bernomor && <Isian nama={`nomor-${x.id}`} label={NOMOR[ke]!} autoComplete="off" />}
                    {ke === "terbit" && <Isian nama={`pos_tetap-${x.id}`} label="Pos tarif penetapan" inputMode="numeric" placeholder="8 digit" autoComplete="off" />}
                    {ke === "ditolak" && <Isian nama={`alasan-${x.id}`} label="Alasan penolakan" autoComplete="off" />}
                    <Sebab g={b.gagal[x.id]} />
                  </li>
                ))}
              </ul>
              <Bungkus nama="catatan" label={balik ? "Yang perlu diperbaiki" : "Catatan internal (boleh kosong)"} bantu="Sama untuk semua berkas. Tidak tampil untuk PTSP dan pemohon." galat={b.galat}><textarea {...sifat("catatan", b.galat, true)} rows={2} /></Bungkus>
              <Galat galat={b.galat} kolom={["tanggal", "catatan"]} />
              <div className="baris"><button className="tombol utama" disabled={b.sibuk}>{b.sibuk ? "Menyimpan" : `Simpan ${untuk.length} berkas`}</button><button type="button" className="tombol" onClick={b.tutup}>Tidak jadi</button></div>
            </>
          )}
        </form>
      </Dialog>
    </>
  );
}
