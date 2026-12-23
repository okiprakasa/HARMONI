"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormDialog } from "./form-dialog";
import { Bungkus, Galat, Isian, sifat } from "./isian";
import { useKabar } from "./kabar";
import { bacaForm, useKirim } from "./kirim";

export function BuatTiket({ topik, nadine }: { topik: string[]; nadine?: string }) {
  const router = useRouter();
  const kabar = useKabar();
  const { sibuk, galat, jalankan } = useKirim();
  return (
    <form
      className="tumpuk lembar" noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const d = await jalankan<{ id: string }>("/api/tiket", bacaForm(e.currentTarget));
        if (d) { kabar({ teks: "Pertanyaan terkirim. Jawabannya muncul di halaman ini." }); router.push(`/tiket/${d.id}`); }
      }}
    >
      <Isian nama="topik" label="Topik" list="daftar-topik" placeholder="Misalnya barang contoh" autoComplete="off" galat={galat} />
      <datalist id="daftar-topik">{topik.map((t) => <option key={t} value={t} />)}</datalist>
      <Bungkus nama="pertanyaan" label="Pertanyaan" galat={galat}><textarea {...sifat("pertanyaan", galat)} rows={6} /></Bungkus>
      <Isian nama="id_nadine" label="ID Nadine (boleh kosong)" inputMode="numeric" autoComplete="off" defaultValue={nadine} bantu="Diisi bila pertanyaannya tentang satu permohonan." galat={galat} />
      <Galat galat={galat} kolom={["topik", "pertanyaan", "id_nadine"]} />
      <div className="baris"><button className="tombol utama" disabled={sibuk}>{sibuk ? "Mengirim" : "Kirim pertanyaan"}</button><Link className="tombol" href="/tiket">Kembali ke daftar</Link></div>
    </form>
  );
}

export function BalasTiket({ id, analis }: { id: string; analis: boolean }) {
  const router = useRouter();
  const kabar = useKabar();
  const { sibuk, galat, jalankan } = useKirim();
  return (
    <form
      className="tumpuk lembar" noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget;
        if (await jalankan(`/api/tiket/${id}/pesan`, bacaForm(f))) { f.reset(); kabar({ teks: analis ? "Jawaban terkirim." : "Pertanyaan lanjutan terkirim." }); router.refresh(); }
      }}
    >
      <Bungkus kunci="pesan" nama="isi" label={analis ? "Jawaban" : "Pertanyaan lanjutan"} bantu={analis ? "Keterangan bahwa jawaban ini bersifat bimbingan ditambahkan otomatis." : undefined} galat={galat}><textarea {...sifat("isi", galat, analis, "pesan")} rows={5} /></Bungkus>
      <Galat galat={galat} kolom={["isi"]} />
      <div><button className={analis ? "tombol utama" : "tombol"} disabled={sibuk}>{sibuk ? "Mengirim" : analis ? "Kirim jawaban" : "Kirim pertanyaan lanjutan"}</button></div>
    </form>
  );
}

export type Pilihan = { id: string; nama: string; seksi: string | null };
/** Pilihan pelaksana, dikelompokkan per seksi. */
function OpsiPelaksana({ pelaksana }: { pelaksana: Pilihan[] }) {
  return [...new Set(pelaksana.map((x) => x.seksi))].map((s) => (
    <optgroup key={s ?? ""} label={s ?? "Tanpa seksi"}>{pelaksana.filter((x) => x.seksi === s).map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}</optgroup>
  ));
}

export function AlihkanTiket({ id, pelaksana }: { id: string; pelaksana: Pilihan[] }) {
  return (
    <FormDialog
      alamat={`/api/tiket/${id}/alihkan`} tombol="Alihkan ke petugas lain" judul="Alihkan tiket" simpan="Alihkan tiket" berhasil="Tiket dialihkan."
      anak={(g) => <Bungkus nama="petugas_id" label="Petugas yang menjawab" galat={g}><select {...sifat("petugas_id", g)} defaultValue=""><option value="" disabled>Pilih petugas</option><OpsiPelaksana pelaksana={pelaksana} /></select></Bungkus>}
    />
  );
}

export function JadikanFaq({ id, pesan_id, awal, topik }: { id: string; pesan_id: string; awal: { topik: string; pertanyaan: string; jawaban: string }; topik: string[] }) {
  const k = (n: string) => `faq-${pesan_id}-${n}`;
  return (
    <FormDialog
      alamat={`/api/tiket/${id}/faq`} tetap={{ pesan_id }} tombol="Jadikan FAQ" judul="Jadikan FAQ" simpan="Ajukan ke Kasi" berhasil="FAQ diajukan dan menunggu persetujuan Kasi." gaya="tombol polos"
      anak={(g) => (
        <>
          <p className="peringatan">FAQ dibaca umum. Hapus nama perusahaan, ID Nadine, dan rincian barang yang bisa dikenali.</p>
          <Isian kunci={k("topik")} nama="topik" label="Topik" list={k("daftar")} defaultValue={awal.topik} galat={g} />
          <datalist id={k("daftar")}>{topik.map((t) => <option key={t} value={t} />)}</datalist>
          <Bungkus kunci={k("pertanyaan")} nama="pertanyaan" label="Pertanyaan" galat={g}><textarea {...sifat("pertanyaan", g, null, k("pertanyaan"))} rows={3} defaultValue={awal.pertanyaan} /></Bungkus>
          <Bungkus kunci={k("jawaban")} nama="jawaban" label="Jawaban" galat={g}><textarea {...sifat("jawaban", g, null, k("jawaban"))} rows={6} defaultValue={awal.jawaban} /></Bungkus>
          <Isian kunci={k("dasar")} nama="dasar" label="Dasar" placeholder="PMK 194/PMK.04/2016 Pasal ..." galat={g} />
        </>
      )}
    />
  );
}

export type HariPiket = { tanggal: string; nama: string; libur: boolean; terkunci: boolean; petugas: { id: string; nama: string } | null };
export function JadwalPiket({ hari, pelaksana }: { hari: HariPiket[]; pelaksana: Pilihan[] }) {
  const router = useRouter();
  const kabar = useKabar();
  const { sibuk, galat, jalankan } = useKirim();
  const bisa = hari.filter((h) => !h.terkunci && !h.libur);
  return (
    <form
      className="tumpuk lembar" noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (await jalankan("/api/piket", { hari: bacaForm(e.currentTarget) }, "PUT")) { kabar({ teks: "Jadwal piket tersimpan." }); router.refresh(); }
      }}
    >
      {hari.map((h) => bisa.includes(h) ? (
        <Bungkus key={h.tanggal} nama={h.tanggal} label={h.nama} galat={galat}>
          <select {...sifat(h.tanggal, galat)} defaultValue={h.petugas?.id ?? ""}><option value="">Belum ada petugas, tiket masuk ke Kasi</option><OpsiPelaksana pelaksana={pelaksana} /></select>
        </Bungkus>
      ) : <BarisHari key={h.tanggal} h={h} />)}
      <Galat galat={galat} kolom={bisa.map((h) => h.tanggal)} />
      {bisa.length > 0 ? <div><button className="tombol utama" disabled={sibuk}>Simpan jadwal piket</button></div> : <p className="redup">Tidak ada hari yang masih bisa diubah pada minggu ini.</p>}
    </form>
  );
}
export const BarisHari = ({ h }: { h: HariPiket }) => (
  <div><strong>{h.nama}</strong><div className={h.petugas && !h.libur ? undefined : "redup"}>{h.libur ? "Bukan hari kerja" : h.petugas?.nama ?? "Belum ada petugas, tiket masuk ke Kasi"}</div></div>
);
