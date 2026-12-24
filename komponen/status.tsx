"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { bacaSurat } from "@/lib/pustaka/formulir";
import { bacaNaskah, nomorUntuk } from "@/lib/pustaka/nadine";
import { kembali, type Status } from "@/lib/status";
import { Dialog } from "./dialog";
import { BacaBerkas, isiFormulir, Tempel } from "./isi-otomatis";
import { Bungkus, Galat, Isian, sifat } from "./isian";
import { useKabar } from "./kabar";
import { bacaForm, kirim, useKirim } from "./kirim";

export type Langkah = { ke: Status; nama: string; perluIsian: boolean };
type Props = { id: string; status: Status; langkah: Langkah[]; hariIni: string; utama?: boolean; ringkas?: boolean; untuk?: string };

export const TANGGAL: Partial<Record<Status, string>> = {
  permintaan_data: "Tanggal surat permintaan data", uji_lab: "Tanggal ND uji lab", hasil_lab: "Tanggal SHPIB", terbit: "Tanggal PKSI", ditolak: "Tanggal surat penolakan",
};
export const NOMOR: Partial<Record<Status, string>> = {
  permintaan_data: "Nomor surat permintaan data", uji_lab: "Nomor ND uji lab", hasil_lab: "Nomor SHPIB", terbit: "Nomor PKSI", ditolak: "Nomor surat penolakan",
};

export const DOKUMEN: Partial<Record<Status, string>> = { permintaan_data: "permintaan_data", uji_lab: "nd_uji_lab", hasil_lab: "shpib", terbit: "pksi", ditolak: "surat_penolakan" };

/** Status tanpa data wajib tersimpan dengan satu ketukan. Sisanya membuka satu dialog pendek. */
export function PindahStatus({ id, status, langkah, hariIni, utama, ringkas, untuk }: Props) {
  const router = useRouter();
  const kabar = useKabar();
  const { sibuk: mengirim, galat, setGalat, jalankan } = useKirim();
  // Tombol mati sampai halaman menampilkan status terbaru.
  const [memuat, mulai] = useTransition();
  const sibuk = mengirim || memuat;
  // Dialog memegang langkah dan status saat dibuka, supaya isian tidak berpindah ke status lain ketika halaman diperbarui.
  const [terbuka, setTerbuka] = useState<{ langkah: Langkah; dari: Status } | null>(null);
  const formulir = useRef<HTMLFormElement>(null);
  const [berkas, setBerkas] = useState<File | null>(null), [kabarTempel, setKabarTempel] = useState<string | null>(null);
  const pertama = langkah[0] ?? terbuka?.langkah;
  if (!pertama) return null;
  const pilihan = terbuka?.langkah ?? pertama;
  const dari = terbuka?.dari ?? status;

  const tersimpan = (d: { status: Status; nama: string }) => {
    mulai(() => router.refresh());
    kabar({
      cap: true, teks: `Status tersimpan: ${d.nama}.`,
      aksi: {
        nama: "Urungkan",
        kerjakan: async () => {
          const j = await kirim<{ nama: string }>(`/api/permohonan/${id}/urungkan`, { dari: d.status });
          kabar({ teks: j.ok ? `Status kembali ke: ${j.data.nama}.` : j.galat });
          mulai(() => router.refresh());
        },
      },
    });
  };
  const buka = (l: Langkah) => { setGalat(null); setBerkas(null); setKabarTempel(null); setTerbuka({ langkah: l, dari: status }); };
  const simpanLangsung = async (l: Langkah) => {
    const d = await jalankan<{ status: Status; nama: string }>(`/api/permohonan/${id}/status`, { dari: status, ke: l.ke, tanggal: hariIni });
    if (d) tersimpan(d);
    else buka(l);
  };
  const kolom = ["tanggal", "nomor", "pos_tetap", "alasan", "catatan"];
  const perbaikan = kembali(pilihan.ke, dari);

  return (
    <>
      <div className="baris">
        <button type="button" className={utama ? "tombol utama" : "tombol"} disabled={sibuk} aria-label={untuk && `${pertama.nama}, ${untuk}`} onClick={() => (pertama.perluIsian ? buka(pertama) : simpanLangsung(pertama))}>{pertama.nama}</button>
        {!ringkas && langkah.slice(1).map((l) => (
          <button key={l.ke} type="button" className="tombol" disabled={sibuk} onClick={() => (l.perluIsian ? buka(l) : simpanLangsung(l))}>{l.nama}</button>
        ))}
        {!ringkas && !pertama.perluIsian && <button type="button" className="tombol polos" disabled={sibuk} onClick={() => buka(pertama)}>Pakai tanggal lain atau catatan</button>}
      </div>
      <Dialog buka={terbuka !== null} tutup={() => setTerbuka(null)} judul={pilihan.nama}>
        <form
          ref={formulir} className="tumpuk" noValidate key={pilihan.ke}
          onSubmit={async (e) => {
            e.preventDefault();
            const { ikut_berkas, ...isi } = bacaForm(e.currentTarget), jenis = DOKUMEN[pilihan.ke];
            const d = await jalankan<{ status: Status; nama: string }>(`/api/permohonan/${id}/status`, { ...isi, dari, ke: pilihan.ke });
            if (!d) return;
            setTerbuka(null); tersimpan(d);
            if (berkas && ikut_berkas && jenis) {
              const f = new FormData();
              f.set("jenis", jenis); f.set("berkas", berkas);
              const j = await kirim(`/api/permohonan/${id}/dokumen`, f);
              if (!j.ok) kabar({ teks: `Status tersimpan, tetapi berkasnya belum. ${j.galat}` });
              mulai(() => router.refresh());
            }
          }}
        >
          <h2>{pilihan.nama}</h2>
          {NOMOR[pilihan.ke] && (
            <div className="baris isi-cepat">
              <Tempel nama="Tempel dari Nadine" bantu="Salin kartu naskahnya di Nadine, yang memuat nomor dan tanggalnya." terbaca={(t) => {
                // Satu halaman Nadine memuat banyak kartu. Bila lebih dari satu yang sesuai langkah ini, tidak ditebak.
                const semua = bacaNaskah(t, hariIni), cocok = semua.length > 1 ? semua.filter((x) => x.ke === pilihan.ke) : semua, n = cocok.length === 1 ? cocok[0] : undefined, s = semua.length > 1 ? {} : bacaSurat(t);
                if (semua.length > 1 && !n) { setKabarTempel(cocok.length ? `Ada ${cocok.length} naskah untuk langkah ini. Salin satu kartu saja, atau tempel semuanya di halaman Berkas saya.` : "Tidak ada naskah untuk langkah ini di salinan itu."); return true; }
                const nomor = nomorUntuk(pilihan.ke, n?.nomor ?? s.nomor ?? null), tanpaNomor = n?.nomor && !nomor;
                const banyak = isiFormulir(formulir.current!, { nomor, tanggal: n?.tanggal ?? s.tanggal, pos_tetap: s.pos_tetap, alasan: pilihan.ke === "ditolak" ? s.alasan : null });
                setKabarTempel(`${banyak ? `${banyak} isian terisi${semua.length > 1 ? ` dari "${n!.hal}"` : ""}. Periksa yang bertanda kuning.` : "Nomor dan tanggal tidak ditemukan di teks itu."}${tanpaNomor ? " Nomor PKSI ada di dalam keputusannya. Ketuk Isi dari berkas surat supaya terisi." : ""}`);
                return banyak > 0;
              }} />
              <BacaBerkas nama="Isi dari berkas surat" untuk="surat" terbaca={(isi, b) => { setBerkas(b); return isiFormulir(formulir.current!, isi); }} />
              {kabarTempel && <span className="kecil penuh-baris" role="status">{kabarTempel}</span>}
            </div>
          )}
          {NOMOR[pilihan.ke] && <Isian nama="nomor" label={NOMOR[pilihan.ke]!} galat={galat} autoComplete="off" />}
          <Isian nama="tanggal" type="date" label={dari === "permintaan_data" && pilihan.ke === "pemeriksaan_awal" ? "Tanggal data lengkap diterima" : TANGGAL[pilihan.ke] ?? "Tanggal kejadian"} defaultValue={hariIni} max={hariIni} galat={galat} />
          {pilihan.ke === "uji_lab" && <Isian nama="nomor_ceisa" label="Nomor permohonan CEISA (boleh kosong)" autoComplete="off" />}
          {pilihan.ke === "terbit" && <Isian nama="pos_tetap" label="Pos tarif penetapan" inputMode="numeric" placeholder="8 digit" autoComplete="off" galat={galat} />}
          {pilihan.ke === "ditolak" && <Bungkus nama="alasan" label="Alasan penolakan" galat={galat}><textarea {...sifat("alasan", galat)} /></Bungkus>}
          <Bungkus nama="catatan" label={perbaikan ? "Yang perlu diperbaiki" : "Catatan internal (boleh kosong)"} bantu="Tidak tampil untuk PTSP dan pemohon." galat={galat}><textarea {...sifat("catatan", galat, true)} rows={perbaikan ? 4 : 2} /></Bungkus>
          {berkas && <label className="pilih"><input type="checkbox" name="ikut_berkas" key={berkas.name} defaultChecked={!["terbit", "ditolak"].includes(pilihan.ke)} />{["terbit", "ditolak"].includes(pilihan.ke) ? "Simpan juga berkas ini, dan langsung buka untuk pemohon. Centang bila sudah ditandatangani." : "Simpan juga berkas ini ke dokumen permohonan"}</label>}
          <Galat galat={galat} kolom={kolom} />
          <div className="baris">
            <button className="tombol utama" disabled={sibuk}>{sibuk ? "Menyimpan" : "Simpan status"}</button>
            <button type="button" className="tombol" onClick={() => setTerbuka(null)}>Tidak jadi</button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function UrungkanStatus({ id, status, nama }: { id: string; status: Status; nama: string }) {
  const router = useRouter();
  const kabar = useKabar();
  const [sibuk, setSibuk] = useState(false);
  return (
    <button
      type="button" className="tombol polos" disabled={sibuk}
      onClick={async () => {
        setSibuk(true);
        const j = await kirim<{ nama: string }>(`/api/permohonan/${id}/urungkan`, { dari: status });
        setSibuk(false);
        kabar({ teks: j.ok ? `Status kembali ke: ${j.data.nama}.` : j.galat });
        router.refresh();
      }}
    >
      Urungkan status {nama}
    </button>
  );
}
