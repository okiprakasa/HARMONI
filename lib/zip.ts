import { inflateRawSync } from "node:zlib";

type Isi = { nama: string; ukuran: number; mampat: number; cara: number; letak: number };
/** Daftar isi ZIP, dibaca tanpa membuka isinya. Kosong bila bukan ZIP yang utuh. */
function daftarIsi(b: Buffer): Isi[] {
  const akhir = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (akhir < 0 || akhir + 22 > b.length) return [];
  const isi: Isi[] = [];
  let letak = b.readUInt32LE(akhir + 16);
  for (let n = b.readUInt16LE(akhir + 10); n > 0; n--) {
    if (letak + 46 > b.length || b.readUInt32LE(letak) !== 0x02014b50) return [];
    const nama = b.readUInt16LE(letak + 28);
    isi.push({ cara: b.readUInt16LE(letak + 10), mampat: b.readUInt32LE(letak + 20), ukuran: b.readUInt32LE(letak + 24), letak: b.readUInt32LE(letak + 42), nama: b.toString("utf8", letak + 46, letak + 46 + nama) });
    letak += 46 + nama + b.readUInt16LE(letak + 30) + b.readUInt16LE(letak + 32);
  }
  return isi;
}
/** Ukuran seluruh isi setelah dibuka, untuk menolak berkas yang mengembang di luar wajar. */
export const ukuranBukaZip = (b: Buffer) => daftarIsi(b).reduce((n, x) => n + x.ukuran, 0);

/** Membuka satu isi atau beberapa. Batasnya untuk semua hasil sekaligus dan berlaku pada hasil sebenarnya, bukan pada ukuran yang tertulis. */
export function bukaZip(b: Buffer, nama: string | RegExp, maks = 50 * 1_048_576): Buffer[] {
  const cocok = daftarIsi(b).filter((x) => (typeof nama === "string" ? x.nama === nama : nama.test(x.nama)));
  if (cocok.length > 200) throw new Error("Isi ZIP terlalu banyak.");
  let sisa = maks;
  return cocok.map((x) => {
    if (x.letak + 30 > b.length || b.readUInt32LE(x.letak) !== 0x04034b50) throw new Error("ZIP rusak.");
    const awal = x.letak + 30 + b.readUInt16LE(x.letak + 26) + b.readUInt16LE(x.letak + 28), isi = b.subarray(awal, awal + x.mampat);
    if (x.cara === 0 && (sisa -= isi.length) >= 0) return isi;
    if (x.cara !== 8) throw new Error("Cara pemampatan ZIP tidak dikenal.");
    const hasil = inflateRawSync(isi, { maxOutputLength: Math.max(1, sisa) });
    sisa -= hasil.length;
    return hasil;
  });
}
