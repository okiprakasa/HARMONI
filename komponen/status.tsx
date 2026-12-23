"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { kembali, type Status } from "@/lib/status";
import { Dialog } from "./dialog";
import { Bungkus, Galat, Isian, sifat } from "./isian";
import { useKabar } from "./kabar";
import { bacaForm, kirim, useKirim } from "./kirim";

export type Langkah = { ke: Status; nama: string; perluIsian: boolean };
type Props = { id: string; status: Status; langkah: Langkah[]; hariIni: string; utama?: boolean; ringkas?: boolean; untuk?: string };

const TANGGAL: Partial<Record<Status, string>> = {
  permintaan_data: "Tanggal surat permintaan data", uji_lab: "Tanggal ND uji lab", hasil_lab: "Tanggal SHPIB", terbit: "Tanggal PKSI", ditolak: "Tanggal surat penolakan",
};
const NOMOR: Partial<Record<Status, string>> = {
  permintaan_data: "Nomor surat permintaan data", uji_lab: "Nomor ND uji lab", hasil_lab: "Nomor SHPIB", terbit: "Nomor PKSI", ditolak: "Nomor surat penolakan",
};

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
  const pertama = langkah[0] ?? terbuka?.langkah;
  if (!pertama) return null;
  const pilihan = terbuka?.langkah ?? pertama;
  const dari = terbuka?.dari ?? status;

  const tersimpan = (d: { status: Status; nama: string }) => {
    mulai(() => router.refresh());
    kabar({
      teks: `Status tersimpan: ${d.nama}.`,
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
  const buka = (l: Langkah) => { setGalat(null); setTerbuka({ langkah: l, dari: status }); };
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
          className="tumpuk" noValidate key={pilihan.ke}
          onSubmit={async (e) => {
            e.preventDefault();
            const d = await jalankan<{ status: Status; nama: string }>(`/api/permohonan/${id}/status`, { ...bacaForm(e.currentTarget), dari, ke: pilihan.ke });
            if (d) { setTerbuka(null); tersimpan(d); }
          }}
        >
          <h2>{pilihan.nama}</h2>
          {NOMOR[pilihan.ke] && <Isian nama="nomor" label={NOMOR[pilihan.ke]!} galat={galat} autoComplete="off" />}
          <Isian nama="tanggal" type="date" label={dari === "permintaan_data" && pilihan.ke === "pemeriksaan_awal" ? "Tanggal data lengkap diterima" : TANGGAL[pilihan.ke] ?? "Tanggal kejadian"} defaultValue={hariIni} max={hariIni} galat={galat} />
          {pilihan.ke === "uji_lab" && <Isian nama="nomor_ceisa" label="Nomor permohonan CEISA (boleh kosong)" autoComplete="off" />}
          {pilihan.ke === "terbit" && <Isian nama="pos_tetap" label="Pos tarif penetapan" inputMode="numeric" placeholder="8 digit" autoComplete="off" galat={galat} />}
          {pilihan.ke === "ditolak" && <Bungkus nama="alasan" label="Alasan penolakan" galat={galat}><textarea {...sifat("alasan", galat)} /></Bungkus>}
          <Bungkus nama="catatan" label={perbaikan ? "Yang perlu diperbaiki" : "Catatan internal (boleh kosong)"} bantu="Tidak tampil untuk PTSP dan pemohon." galat={galat}><textarea {...sifat("catatan", galat, true)} rows={perbaikan ? 4 : 2} /></Bungkus>
          <Galat galat={galat} kolom={kolom} />
          <div className="baris">
            <button className="tombol utama" disabled={sibuk}>{sibuk ? "Menyimpan" : "Simpan status"}</button>
            <button type="button" className="tombol" onClick={() => setTerbuka(null)}>Tutup tanpa menyimpan</button>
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
