/** Ukuran seluruh isi ZIP setelah dibuka, dibaca dari daftar isinya tanpa membukanya. Nol bila bukan ZIP yang utuh. */
export function ukuranBukaZip(b: Buffer): number {
  const akhir = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (akhir < 0 || akhir + 22 > b.length) return 0;
  let letak = b.readUInt32LE(akhir + 16), jumlah = 0;
  for (let n = b.readUInt16LE(akhir + 10); n > 0; n--) {
    if (letak + 46 > b.length || b.readUInt32LE(letak) !== 0x02014b50) return 0;
    jumlah += b.readUInt32LE(letak + 24);
    letak += 46 + b.readUInt16LE(letak + 28) + b.readUInt16LE(letak + 30) + b.readUInt16LE(letak + 32);
  }
  return jumlah;
}
