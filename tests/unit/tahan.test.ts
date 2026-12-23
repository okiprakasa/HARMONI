import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { alamatIp } from "@/lib/batas-laju";
import { ciriDari, kenaliTag, tebakJenis, tebakNama, type Padanan } from "@/lib/pustaka/aturan";
import { lepasXml, rapi, teksXlsx, titikGambar } from "@/lib/pustaka/baca-berkas";
import { bukaZip } from "@/lib/zip";

/** ZIP kecil untuk uji. Beberapa nama boleh menunjuk ke isi yang sama. */
function zip(isi: [nama: string, data: string][], kembar: string[] = []): Buffer {
  const lokal: Buffer[] = [], pusat: Buffer[] = [];
  let letak = 0;
  const daftar = (nama: string, m: Buffer, ukuran: number, di: number) => {
    const n = Buffer.from(nama), p = Buffer.alloc(46);
    p.writeUInt32LE(0x02014b50, 0); p.writeUInt16LE(8, 10); p.writeUInt32LE(m.length, 20); p.writeUInt32LE(ukuran, 24); p.writeUInt16LE(n.length, 28); p.writeUInt32LE(di, 42);
    pusat.push(p, n);
  };
  for (const [nama, data] of isi) {
    const n = Buffer.from(nama), m = deflateRawSync(Buffer.from(data)), k = Buffer.alloc(30);
    k.writeUInt32LE(0x04034b50, 0); k.writeUInt16LE(8, 8); k.writeUInt16LE(n.length, 26);
    daftar(nama, m, data.length, letak);
    if (!letak) for (const x of kembar) daftar(x, m, data.length, 0);
    lokal.push(k, n, m); letak += 30 + n.length + m.length;
  }
  const akhir = Buffer.alloc(22);
  akhir.writeUInt32LE(0x06054b50, 0); akhir.writeUInt16LE(isi.length + kembar.length, 10); akhir.writeUInt32LE(letak, 16);
  return Buffer.concat([...lokal, ...pusat, akhir]);
}

const padanan: Padanan[] = [{ jenis: "komposisi", istilah: "susu skim", padanan: ["skim milk"] }];
describe("naskah yang sengaja dibuat berat tidak membuat server macet", () => {
  const POTONG = ["a", "A1", "1", " ", "\t", "\n", " \n", "\t \n", "\u00a0", "1.", "AB-", "A/", "Nomor 1-", "Nomor1/", "PKSI ", "PKSI Nomor ", "Penetapan Klasifikasi Sebelum Impor ", "pos 1901, ", "1901, ", "pos ", "KUMHS 1, ", "KUMHS ", "1, ", "SHPIB nomor ", "min ", "5% ", "gula 5% ", "komposisi 5%, ", "merek:", "nama barang:", "nama barang ", "tanggal 1 mei 2022 ", "<", "&", "&#", "<w:t>", "(", "."];
  it.each(POTONG)("%j", (x) => {
    const awal = performance.now(), teks = rapi(lepasXml(x.repeat(Math.ceil(400_000 / x.length))));
    // Dua kali: sesudah dirapikan, dan mentah seandainya ada jalur yang melewatinya.
    for (const t of [teks, x.repeat(Math.ceil(400_000 / x.length))]) { const tag = kenaliTag(t, padanan); tebakJenis(t); tebakNama(t, "a.pdf"); ciriDari({ nama: "x", lain: [t], tag }, padanan); }
    expect(performance.now() - awal).toBeLessThan(3000);
  });
});

it("isi ZIP dibatasi secara keseluruhan, bukan per berkas", () => {
  const besar = zip([["word/document.xml", "a".repeat(1_000_000)]], Array.from({ length: 30 }, (_, i) => `word/header${i}.xml`));
  expect(bukaZip(besar, "word/document.xml")).toHaveLength(1);
  expect(() => bukaZip(besar, /^word\//, 10_000_000)).toThrow();
  expect(() => bukaZip(zip([["a1", "x"]], Array.from({ length: 300 }, () => "a1")), /a1/)).toThrow("terlalu banyak");
});

it("lembar kerja dibaca bersama angka dan persentasenya", () => {
  const x = zip([
    ["xl/sharedStrings.xml", "<sst><si><t>Susu skim</t></si><si><r><t>Lemak </t></r><r><t>nabati</t></r></si></sst>"],
    ["xl/styles.xml", '<styleSheet><numFmts><numFmt numFmtId="164" formatCode="0.0%"/></numFmts><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="9"/><xf numFmtId="164"/></cellXfs></styleSheet>'],
    ["xl/worksheets/sheet1.xml", '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" s="1"><v>0.6</v></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2" s="2"><v>0.125</v></c></row><row r="3"><c r="A3" t="inlineStr"><is><t>Pos</t></is></c><c r="B3"><v>19019099</v></c></row></sheetData>'],
  ]);
  expect(teksXlsx(x)).toBe("Susu skim\t60%\nLemak nabati\t12.5%\nPos\t19019099");
});

it("teks dirapikan tanpa menghilangkan baris dan kolom", () => {
  expect(rapi("Nama barang\t :\t Krimer  \r\n\r\n\r\n\r\nPos      1901\0")).toBe("Nama barang\t:\tKrimer\n\nPos  1901".replace("\t:\t", "\t:\t"));
});

it("ukuran gambar dibaca dari kepalanya", () => {
  const png = Buffer.alloc(33); png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(30_000, 16); png.writeUInt32BE(20_000, 20);
  expect(titikGambar(png)).toBe(600_000_000);
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0x04, 0x00, 0x03, 0x00, 1, 1, 0x11, 0]);
  expect(titikGambar(jpg)).toBe(1024 * 768);
});

it("satu blok IPv6 dihitung sebagai satu alamat", () => {
  const ip = (x: string) => alamatIp(new Headers({ "x-forwarded-for": x }));
  expect(ip("9.9.9.9, 10.0.0.7")).toBe("10.0.0.7");
  expect(ip("::ffff:10.0.0.7")).toBe("10.0.0.7");
  expect(ip("2001:db8:1:2:aaaa::1")).toBe(ip("2001:0db8:0001:0002:bbbb:cccc:dddd:eeee"));
  expect(ip("2001:db8:1:3::1")).not.toBe(ip("2001:db8:1:2::1"));
  expect(ip("2001:db8::1")).toBe("2001:db8:0:0::/64");
  expect(alamatIp(new Headers())).toBe("tidak-diketahui");
});
