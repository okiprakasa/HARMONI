import { readSheet } from "read-excel-file/node";
import writeExcelFile from "write-excel-file/node";
import { z } from "zod";
import { Galat } from "@/lib/galat";
import type { PenggunaSesi } from "@/lib/sesi";
import { STATUS, type Status } from "@/lib/status";
import { isi, tanggalSah } from "@/lib/waktu";
import { ukuranBukaZip } from "@/lib/zip";
import { daftarkan, pindahStatus, transaksi } from "./permohonan";
import { skemaPermohonan, skemaStatus, type IsianStatus } from "./skema";

const KOLOM = [
  ["ID Nadine", "id_nadine", "90009001"], ["Jenis", "jenis", "Baru"], ["Nomor PKSI asal", "nomor_pksi_asal", ""],
  ["Nomor surat", "nomor_surat", "CTH-01/2026"], ["Tanggal permohonan", "tanggal_surat", "2026-08-05"],
  ["Nama perusahaan", "perusahaan", "PT Impor Contoh Satu"], ["Alamat", "alamat", "Jalan Contoh 1, Jakarta"], ["Telepon", "telepon", ""],
  ["Email", "email", "pemohon@perusahaan.contoh"], ["NPWP", "npwp", ""], ["Nomor identitas kepabeanan", "nomor_identitas", ""],
  ["Uraian barang", "nama_barang", "Bubuk Kakao Contoh"], ["Merek", "merek", "Contoh"], ["Pelabuhan pemasukan", "pelabuhan", "Tanjung Priok"],
  ["Pendapat pos tarif", "pos_pendapat", "18050000"], ["Tanggal diterima", "tanggal_diterima", "2026-08-06"], ["Tanggal lengkap", "tanggal_lengkap", "2026-08-06"],
  ["Email pelaksana", "email_pelaksana", ""], ["Tanggal sampai di pelaksana", "tanggal_pelaksana", ""],
  ["Nomor ND uji lab", "nomor_nd", ""], ["Tanggal ND uji lab", "tanggal_nd", ""], ["Nomor SHPIB", "nomor_shpib", ""], ["Tanggal SHPIB", "tanggal_shpib", ""],
  ["Status terakhir", "status", "Terdaftar"], ["Tanggal status", "tanggal_status", ""], ["Nomor surat status", "nomor_status", ""],
  ["Pos tarif penetapan", "pos_tetap", ""], ["Alasan penolakan", "alasan", ""],
] as const;
type Kunci = (typeof KOLOM)[number][1];
type Baris = Record<Kunci, string>;

export const templat = () =>
  writeExcelFile(
    [KOLOM.map(([nama]) => ({ value: nama, fontWeight: "bold" as const })), KOLOM.map(([, , contoh]) => ({ value: contoh, type: String }))],
    { columns: KOLOM.map(([nama]) => ({ width: Math.max(16, nama.length + 2) })), sheet: "Permohonan" },
  ).toBuffer();

const BULAN = ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember"];
/** Menerima tanggal Excel, 2026-08-06, 06/08/2026, 6-8-2026, dan 6 Agustus 2026. Tanggal lain dikembalikan apa adanya supaya dilaporkan. */
export function bacaTanggal(s: string): string {
  if (tanggalSah(s)) return s;
  const angka = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(s);
  const kata = /^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/i.exec(s);
  const bulan = kata ? BULAN.findIndex((b) => b === kata[2]!.toLowerCase() || b.slice(0, 3) === kata[2]!.toLowerCase()) + 1 : 0;
  const t = angka ? [angka[3], angka[2], angka[1]] : kata && bulan ? [kata[3], String(bulan), kata[1]] : null;
  return t ? `${t[0]}-${t[1]!.padStart(2, "0")}-${t[2]!.padStart(2, "0")}` : s;
}

function sel(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return isi(v);
  return String(v).trim();
}

export type HasilBaris = { baris: number; id_nadine: string; masalah?: string };

/** Memeriksa atau menyimpan. Setiap baris berdiri sendiri, sehingga baris bermasalah tidak menghentikan yang lain. */
export async function imporExcel(berkas: Buffer, p: PenggunaSesi, simpan: boolean): Promise<HasilBaris[]> {
  if (ukuranBukaZip(berkas) > 60 * 1_048_576) throw new Galat("Isi berkas Excel terlalu besar untuk dibuka. Bagi menjadi beberapa berkas.", 413);
  let lembar: unknown[][];
  try {
    lembar = (await readSheet(berkas)) as unknown[][];
  } catch {
    throw new Galat("Berkas tidak bisa dibaca. Gunakan templat XLSX dari halaman ini.", 415);
  }
  const kepala = (lembar[0] ?? []).map((k) => sel(k).toLowerCase());
  const letak = new Map(KOLOM.map(([nama, kunci]) => [kunci, kepala.indexOf(nama.toLowerCase())]));
  const wajib = (["id_nadine", "perusahaan", "nama_barang", "tanggal_diterima"] as const).filter((k) => letak.get(k) === -1);
  if (wajib.length) throw new Galat(`Kolom ${wajib.map((k) => `"${KOLOM.find((x) => x[1] === k)![0]}"`).join(", ")} tidak ada. Gunakan templat dari halaman ini.`, 422);
  const isiBaris = lembar.slice(1).map((b, i) => ({ nomor: i + 2, b })).filter(({ b }) => b.some((s) => sel(s)));
  if (!isiBaris.length) throw new Galat("Tidak ada baris data di bawah judul kolom.", 422);
  if (isiBaris.length > 1000) throw new Galat("Paling banyak 1.000 baris sekali impor. Bagi berkasnya menjadi beberapa bagian.", 422);

  const terlihat = new Set<string>();
  const hasil: HasilBaris[] = [];
  for (const { nomor, b } of isiBaris) {
    const d = Object.fromEntries(KOLOM.map(([, k]) => [k, letak.get(k)! >= 0 ? sel(b[letak.get(k)!]) : ""])) as Baris;
    try {
      if (terlihat.has(d.id_nadine)) throw new Galat(`ID Nadine ${d.id_nadine} muncul lebih dari sekali di berkas ini.`);
      terlihat.add(d.id_nadine);
      await transaksi(async (k) => {
        await satuBaris(k, d, p);
        if (!simpan) throw new Batal();
      });
      hasil.push({ baris: nomor, id_nadine: d.id_nadine });
    } catch (e) {
      if (e instanceof Batal) hasil.push({ baris: nomor, id_nadine: d.id_nadine });
      else if (e instanceof Galat) hasil.push({ baris: nomor, id_nadine: d.id_nadine, masalah: e.message });
      else if (e instanceof z.ZodError) hasil.push({ baris: nomor, id_nadine: d.id_nadine, masalah: [...new Set(e.issues.map((i) => i.message))].join(" ") });
      else {
        // Baris lain sudah tersimpan sendiri-sendiri, jadi hasilnya tetap dilaporkan.
        console.error("Baris impor gagal:", e instanceof Error ? e.name : "");
        hasil.push({ baris: nomor, id_nadine: d.id_nadine, masalah: "Belum bisa disimpan karena gangguan di server. Impor lagi baris ini." });
      }
    }
  }
  return hasil;
}

/** Pemeriksaan memakai jalur simpan yang sama lalu dibatalkan, sehingga hasil periksa dan simpan tidak mungkin berbeda. */
class Batal extends Error {}

async function satuBaris(k: Parameters<typeof daftarkan>[0], d: Baris, p: PenggunaSesi) {
  const t = (s: string) => bacaTanggal(s);
  const data = skemaPermohonan.parse({
    ...d, jenis: d.jenis.toLowerCase() || "baru", tanggal_surat: t(d.tanggal_surat), tanggal_diterima: t(d.tanggal_diterima), tanggal_lengkap: t(d.tanggal_lengkap),
  });
  const nama = d.status.toLowerCase() || "terdaftar";
  const tujuan = (Object.keys(STATUS) as Status[]).find((s) => STATUS[s].nama.toLowerCase() === nama || s === nama || (nama === "terbit" && s === "terbit"));
  if (!tujuan) throw new Galat(`Status "${d.status}" tidak dikenali.`);
  const { id } = await daftarkan(k, data, p, { kabari: false });
  if (d.email_pelaksana) {
    const pel = await k.pengguna.findUnique({ where: { email: d.email_pelaksana.toLowerCase() } });
    if (!pel || pel.peran !== "pelaksana") throw new Galat(`Pelaksana dengan email ${d.email_pelaksana} tidak ditemukan.`);
    await k.permohonan.update({ where: { id }, data: { pelaksana_id: pel.id, seksi: pel.seksi } });
  }

  let kini: Status = "terdaftar";
  let tgl = data.tanggal_diterima;
  const pindah = async (ke: Status, tanggal: string, lain: Partial<IsianStatus> = {}) => {
    if (kini === ke) return;
    const isian = skemaStatus.parse({ dari: kini, ke, tanggal: tanggal || tgl, ...lain });
    await pindahStatus(k, id, isian, p, null, { kabari: false });
    kini = ke;
    tgl = isian.tanggal > tgl ? isian.tanggal : tgl;
  };
  if (tujuan === "terdaftar") return;
  const akhir = t(d.tanggal_status);
  if (!akhir) throw new Galat("Tanggal status belum diisi.");
  if (tujuan === "dalam_disposisi") return pindah(tujuan, akhir);
  if (!d.email_pelaksana) throw new Galat("Email pelaksana wajib diisi untuk status ini.");
  await pindah("diterima_pelaksana", t(d.tanggal_pelaksana));
  if (d.nomor_nd || d.tanggal_nd) {
    await pindah("uji_lab", t(d.tanggal_nd), { nomor: d.nomor_nd });
    if (tujuan === "uji_lab") return;
    if (!d.nomor_shpib || !d.tanggal_shpib) throw new Galat("Nomor dan tanggal SHPIB wajib diisi karena berkas ini diuji lab.");
    await pindah("hasil_lab", t(d.tanggal_shpib), { nomor: d.nomor_shpib });
    if (tujuan === "hasil_lab") return;
  } else if (tujuan === "uji_lab" || tujuan === "hasil_lab") throw new Galat("Nomor dan tanggal ND uji lab wajib diisi untuk status ini.");
  if (tujuan === "diterima_pelaksana") return;
  // Langkah antara yang tidak dicatat di arsip memakai tanggal status terakhir.
  if (tujuan === "permintaan_data") return pindah(tujuan, akhir, { nomor: d.nomor_status });
  if (tujuan === "pemeriksaan_awal") {
    if ((kini as Status) !== "diterima_pelaksana") throw new Galat('Setelah hasil lab, gunakan status "Penyusunan kajian".');
    return pindah(tujuan, akhir);
  }
  for (const s of ["penyusunan_kajian", "reviu", "persetujuan_direktur"] as const) {
    await pindah(s, akhir);
    if (tujuan === s) return;
  }
  await pindah(tujuan, akhir, { nomor: d.nomor_status, pos_tetap: d.pos_tetap, alasan: d.alasan });
}

