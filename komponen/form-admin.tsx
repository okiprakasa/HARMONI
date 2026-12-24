"use client";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { FormDialog } from "./form-dialog";
import { Bungkus, Galat, Isian, sifat } from "./isian";
import { useKabar } from "./kabar";
import { bacaForm, useKirim, type GalatKirim } from "./kirim";

type Pg = { id: string; nama: string; email: string; peran: string; seksi: string | null; aktif: boolean };
export function FormPengguna({ awal, peran, seksi }: { awal?: Pg; peran: [string, string][]; seksi: string[] }) {
  return (
    <FormDialog
      alamat={awal ? `/api/pengguna/${awal.id}` : "/api/pengguna"} cara={awal ? "PUT" : "POST"} tombol={awal ? "Ubah" : "Tambah pengguna"} untuk={awal?.nama} judul={awal ? "Ubah pengguna" : "Tambah pengguna"} simpan="Simpan pengguna" berhasil="Pengguna tersimpan." gaya={awal ? "tombol polos" : "tombol utama"}
      tetap={awal ? undefined : { aktif: true }}
      anak={(g) => (
        <>
          <Isian nama="nama" label="Nama" defaultValue={awal?.nama} galat={g} autoComplete="off" />
          <Isian nama="email" type="email" label="Email dinas" defaultValue={awal?.email} galat={g} autoComplete="off" />
          <Bungkus nama="peran" label="Peran"><select {...sifat("peran")} defaultValue={awal?.peran ?? "pelaksana"}>{peran.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Bungkus>
          <Isian nama="seksi" label="Seksi" list="daftar-seksi" defaultValue={awal?.seksi ?? ""} galat={g} bantu="Wajib untuk Pelaksana dan Kasi." />
          <datalist id="daftar-seksi">{seksi.map((s) => <option key={s} value={s} />)}</datalist>
          {awal && <label className="pilih"><input type="checkbox" name="aktif" defaultChecked={awal.aktif} />Akun aktif</label>}
        </>
      )}
    />
  );
}

/** Menempel dari Excel atau daftar alamat email. Semua baris tersimpan bersama, atau tidak satu pun. */
export function FormBanyakPengguna({ peran, seksi }: { peran: [string, string][]; seksi: string[] }) {
  return (
    <FormDialog
      alamat="/api/pengguna/banyak" tombol="Tempel banyak pegawai" judul="Tempel banyak pegawai" simpan="Simpan semua pegawai" berhasil="Semua pegawai tersimpan."
      anak={(g) => (
        <>
          <Bungkus nama="daftar" label="Nama dan email" galat={g} bantu="Satu orang per baris. Boleh disalin langsung dari Excel, dengan seksi di kolom ketiga."><textarea {...sifat("daftar", g, true)} rows={7} placeholder={"Analis Contoh Empat, analis4@contoh.go.id\nAnalis Contoh Lima, analis5@contoh.go.id"} /></Bungkus>
          <Bungkus nama="peran" label="Peran untuk semua baris"><select {...sifat("peran")} defaultValue="pelaksana">{peran.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Bungkus>
          <Isian nama="seksi" label="Seksi" list="daftar-seksi" galat={g} bantu="Dipakai untuk baris yang tidak menyebut seksi. Wajib untuk Pelaksana dan Kasi." />
          <datalist id="daftar-seksi">{seksi.map((s) => <option key={s} value={s} />)}</datalist>
        </>
      )}
    />
  );
}

export function FormLibur() {
  return (
    <FormDialog
      alamat="/api/libur" tombol="Tambah hari libur" judul="Tambah hari libur" simpan="Simpan hari libur" berhasil="Hari libur tersimpan. Batas yang masih berjalan sudah dihitung ulang." gaya="tombol utama"
      anak={(g) => (
        <>
          <Bungkus nama="daftar" label="Tanggal dan keterangan" galat={g} bantu="Satu hari per baris. Boleh ditempel sekaligus dari daftar SKB 3 Menteri."><textarea {...sifat("daftar", g, true)} rows={7} placeholder={"17 Agustus 2027 Hari Kemerdekaan\n25/12/2027 Hari Natal"} /></Bungkus>
          <Bungkus nama="jenis" label="Jenis"><select {...sifat("jenis")}><option value="nasional">Libur nasional</option><option value="cuti_bersama">Cuti bersama</option></select></Bungkus>
        </>
      )}
    />
  );
}

/** Setiap simpan menambah versi baru lengkap dengan tanggal mulai berlaku dan dasar tertulisnya. */
export function FormPengaturan({ kunci, hariIni, susun, children }: { kunci: "aturan_jam" | "kolom_tampil" | "masuk" | "lacak" | "berkas" | "notifikasi" | "tiket" | "pustaka"; hariIni: string; susun?: string; children: ReactNode }) {
  const router = useRouter();
  const kabar = useKabar();
  const { sibuk, galat, jalankan } = useKirim();
  return (
    <form
      className="tumpuk lembar" noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const f = e.currentTarget;
        const { berlaku_mulai, dasar_tertulis, ...sisa } = bacaForm(f);
        const h = await jalankan("/api/pengaturan", { kunci, berlaku_mulai, dasar_tertulis, nilai: bentuk(sisa) });
        if (h) { (f.elements.namedItem("dasar_tertulis") as HTMLInputElement).value = ""; kabar({ teks: berlaku_mulai === hariIni ? "Pengaturan tersimpan dan langsung berlaku." : "Pengaturan tersimpan dan berlaku pada tanggal yang dipilih." }); router.refresh(); }
      }}
    >
      {children}
      <div className="kisi">
        <Isian kunci={`${kunci}-berlaku_mulai`} nama="berlaku_mulai" type="date" min={hariIni} defaultValue={hariIni} label="Mulai berlaku" galat={galat} />
        <Isian kunci={`${kunci}-dasar_tertulis`} nama="dasar_tertulis" label="Dasar tertulis" placeholder="Misalnya nomor dan tanggal ND" galat={galat} />
      </div>
      <Pesan galat={galat} />
      <div><button className={susun ? "tombol" : "tombol utama"} disabled={sibuk}>{sibuk ? "Menyimpan" : `Simpan pengaturan${susun ? ` ${susun}` : ""}`}</button></div>
    </form>
  );
}
const Pesan = ({ galat }: { galat: GalatKirim | null }) => <Galat galat={galat} kolom={["berlaku_mulai", "dasar_tertulis"]} />;

/** Nama "ptsp.nama" menjadi objek bertingkat. Isian "domain_pegawai" dipisah per baris atau koma. */
function bentuk(d: Record<string, unknown>) {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(d)) {
    const [a, b] = k.split(".") as [string, string?];
    if (b) ((o[a] ??= {}) as Record<string, unknown>)[b] = v;
    else o[a] = a === "domain_pegawai" ? String(v).split(/[\s,]+/).filter(Boolean) : v;
  }
  return o;
}
