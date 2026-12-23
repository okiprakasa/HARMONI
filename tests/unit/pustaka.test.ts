import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { alamatLokal } from "@/lib/pustaka/ai-lokal";
import { bacaTanggal, berlakuSampai, ciriDari, keadaanKajian, kemiripan, kenaliTag, rapiPos, tebakJenis, tebakNama, type Padanan } from "@/lib/pustaka/aturan";
import { lepasXml } from "@/lib/pustaka/baca-berkas";
import { bukaZip, ukuranBukaZip } from "@/lib/zip";

const padanan: Padanan[] = [
  { jenis: "komposisi", istilah: "susu skim", padanan: ["skim milk", "SMP"] }, { jenis: "komposisi", istilah: "lemak nabati", padanan: ["vegetable fat"] },
  { jenis: "fungsi", istilah: "bahan minuman", padanan: ["beverage base"] }, { jenis: "bentuk", istilah: "cair", padanan: ["liquid"] }, { jenis: "umum", istilah: "data teknis", padanan: ["TDS"] },
];
const nilai = (teks: string, jenis: string) => kenaliTag(teks, padanan).filter((t) => t.jenis === jenis).map((t) => t.nilai);

describe("tag dari aturan", () => {
  it("mengenali pos HS, dan tidak tertipu tanggal atau harga", () => {
    expect(nilai("Ditetapkan pada pos tarif 1901.90.99, bukan 2202.99.90.", "pos_hs")).toEqual(["1901.90.99", "2202.99.90"]);
    expect(nilai("Dipertimbangkan pos 19.01 dan 21.06, serta subpos 2106.90.", "pos_hs")).toEqual(["19.01", "2106.90"]);
    expect(nilai("Tanggal 2026.08.12, harga 1250.00, versi 12.50, bab 77 7701.10.00", "pos_hs")).toEqual([]);
    expect(nilai("HS 19019099 dan HS code: 3920.10", "pos_hs")).toEqual(["1901.90.99", "3920.10"]);
  });
  it("mengenali nomor PKSI, SHPIB, dan KUMHS", () => {
    const t = "PKSI-CTH-01/2026 berdasarkan SHPIB-CTH-02/2026. KUMHS 1, 3(b), dan 6 dipakai. Lihat KUMHS nomor 2 a.";
    expect(nilai(t, "nomor_pksi")).toEqual(["PKSI-CTH-01/2026"]);
    expect(nilai(t, "shpib")).toEqual(["SHPIB-CTH-02/2026"]);
    expect(nilai(t, "kumhs").sort()).toEqual(["KUMHS 1", "KUMHS 2(a)", "KUMHS 3(b)", "KUMHS 6"]);
    expect(nilai("Ditetapkan berdasarkan KUMHS 1 dan 6. Kadar 6.5% tidak dihitung.", "kumhs").sort()).toEqual(["KUMHS 1", "KUMHS 6"]);
    expect(nilai("KUMHS 1 dan 6.5% gula", "kumhs")).toEqual(["KUMHS 1"]);
    expect(nilai("Penetapan Klasifikasi Sebelum Impor\nNomor: KEP-12/BC.02/2026", "nomor_pksi")).toEqual(["KEP-12/BC.02/2026"]);
    expect(nilai("Permohonan PKSI ini memakai KUMHS 1 dan 6 dengan kadar 5%", "nomor_pksi")).toEqual([]);
  });
  it("mengenali komposisi berpersentase dan istilah lewat padanannya", () => {
    expect(nilai("Komposisi: skim milk 12.5%, vegetable fat 8 %, xanthan gum 0,3%", "komposisi")).toEqual(["susu skim 12,5%", "lemak nabati 8%", "xanthan gum 0,3%"]);
    expect(nilai("Diskon harga 10% untuk pembelian", "komposisi")).toEqual([]);
    expect(nilai("A liquid beverage base made from SMP.", "fungsi")).toEqual(["bahan minuman"]);
    expect(nilai("simpan compost di gudang", "komposisi")).toEqual([]);
  });
  it("membaca kadar yang ditulis sebelum bahannya, rentang, dan batas", () => {
    const k = (t: string) => nilai(t, "komposisi").sort();
    expect(k("Komposisi: 60% susu skim dan 40% lemak nabati")).toEqual(["lemak nabati 40%", "susu skim 60%"]);
    expect(k("Barang mengandung 60% susu skim, 25% lemak nabati, dan 15% gula.")).toEqual(["gula 15%", "lemak nabati 25%", "susu skim 60%"]);
    expect(k("Komposisi terdiri dari 82% rumput laut, 9,5% gula")).toEqual(["gula 9,5%", "rumput laut 82%"]);
    expect(k("Komposisi: Susu skim 30-35%, lemak nabati 20 - 25%")).toEqual(["lemak nabati 20-25%", "susu skim 30-35%"]);
    expect(k("Komposisi: susu skim min. 34%, lemak nabati maksimal 28%, gula ± 12%, garam < 5%")).toEqual(["garam < 5%", "gula ± 12%", "lemak nabati maks 28%", "susu skim min 34%"]);
    expect(k("Susu skim 35 persen dan lemak nabati 20 persen")).toEqual(["lemak nabati 20%", "susu skim 35%"]);
    expect(k("Bahan : Gula (45%), Lemak nabati (33%)")).toContain("lemak nabati 33%");
    expect(k("Komposisi: susu skim 30%. Tarif bea masuk 5%, PPN 11%")).toEqual(["susu skim 30%"]);
  });
  it("mengenali cara penulisan nomor dan pos yang beragam", () => {
    const n = (t: string) => nilai(t, "nomor_pksi");
    expect(n("NOMOR KEP-77/BC/2026\nTENTANG\nPENETAPAN KLASIFIKASI SEBELUM IMPOR")).toEqual(["KEP-77/BC/2026"]);
    expect(n("NOMOR : KEP - 77/BC.2/2026 TENTANG PENETAPAN KLASIFIKASI SEBELUM IMPOR")).toEqual(["KEP-77/BC.2/2026"]);
    expect(n("PKSI Nomor KEP-123/BC.2/2026 tanggal 3 Maret 2026")).toEqual(["KEP-123/BC.2/2026"]);
    expect(nilai("PKSI Nomor KEP-123/BC.2/2026 tanggal 3 Maret 2026", "tanggal_pksi")).toEqual(["3 Maret 2026"]);
    expect(n("Penetapan Klasifikasi Sebelum Impor berdasarkan permohonan PT Contoh Nomor S-12/CTH/2026")).toEqual([]);
    expect(n("Permohonan Penetapan Klasifikasi Sebelum Impor Nomor: S-12/CTH/2026")).toEqual([]);
    const s = (t: string) => nilai(t, "shpib");
    expect(s("Surat Hasil Pengujian dan Identifikasi Barang (SHPIB) Nomor: 45/BLBC.2/2026 tanggal 3 Maret 2026")).toEqual(["45/BLBC.2/2026"]);
    expect(s("SHPIB tanggal 3 Maret 2026 nomor S-45/BLBC.2/2026")).toEqual(["S-45/BLBC.2/2026"]);
    const k = (t: string) => nilai(t, "kumhs").sort();
    expect(k("Ketentuan Umum untuk Menginterpretasi Harmonized System (KUMHS) 1 dan 6")).toEqual(["KUMHS 1", "KUMHS 6"]);
    expect(k("KUM-HS 1 dan 6")).toEqual(["KUMHS 1", "KUMHS 6"]);
    expect(k("KUMHS angka 3 huruf b")).toEqual(["KUMHS 3(b)"]);
    expect(k("KUMHS butir 1, butir 3 huruf b, dan butir 6")).toEqual(["KUMHS 1", "KUMHS 3(b)", "KUMHS 6"]);
    const h = (t: string) => nilai(t, "pos_hs").sort();
    expect(h("pos tarif 1901 90 91")).toEqual(["1901.90.91"]);
    expect(h("Pos tarif 3926.90.99/3923.90.90")).toEqual(["3923.90.90", "3926.90.99"]);
    expect(h("pos 1901.90.91.00 pada BTKI lama")).toEqual(["1901.90.91"]);
    expect(h("pos 1901 dan 2106, bukan pos 2026")).toEqual(["19.01", "21.06"]);
    expect(h("Tanggal 12/08/2026 dan 2026.08.12, pos tidak disebut")).toEqual([]);
    expect([bacaTanggal("tanggal 18 Mei 2022"), bacaTanggal("18-05-2022"), bacaTanggal("31/02/2022"), bacaTanggal("tanpa")]).toEqual(["2022-05-18", "2022-05-18", null, null]);
  });
  it("tetap cepat pada naskah panjang", () => {
    const awal = performance.now();
    kenaliTag(`${"a ".repeat(60_000)}${"-".repeat(60_000)}${"1.".repeat(60_000)}${"AB-".repeat(40_000)}`, padanan);
    expect(performance.now() - awal).toBeLessThan(3000);
  });
  it("menebak jenis dan nama berkas", () => {
    expect(tebakJenis("KEMENTERIAN CONTOH\nNOTA PENGANTAR KAJIAN\n")).toBe("nota_pengantar");
    expect(tebakJenis("Surat Hasil Pengujian dan Identifikasi Barang")).toBe("shpib");
    expect(tebakJenis("PENETAPAN KLASIFIKASI SEBELUM IMPOR\nNomor KEP-1/BC/2026\nMenimbang surat hasil pengujian dan identifikasi barang")).toBe("pksi");
    expect(tebakJenis("NOTA DINAS\nHal: Nota Pengantar Kajian PKSI\nberdasarkan Surat Hasil Pengujian")).toBe("nota_pengantar");
    expect(tebakJenis("Permohonan Penetapan Klasifikasi Sebelum Impor PT Contoh")).toBe("arsip");
    expect(tebakNama("Nama barang : Krimer Contoh\nMerek X", "a.pdf")).toBe("Krimer Contoh");
    expect(tebakNama("tanpa label", "kajian_krimer.docx")).toBe("kajian krimer");
  });
});

describe("kemiripan", () => {
  const c = (nama: string, pos: string, lain: string) => ciriDari({ nama, pos, lain: [lain] }, padanan);
  const a = c("Minuman Dasar Susu", "19019099", "cair, mengandung susu skim dan lemak nabati, bahan minuman");
  it("menyebut alasan seperti contoh di spesifikasi", () => {
    const h = kemiripan(a, c("Milky Base", "19019031", "liquid beverage base with skim milk and vegetable fat"));
    expect(h.alasan.slice(0, 2)).toEqual(["pos 1901.90 sama", "sama-sama mengandung susu skim dan lemak nabati"]);
    expect(h.nilai).toBeGreaterThan(70);
  });
  it("simetris, dan barang yang berbeda tidak dianggap serupa", () => {
    const b = c("Baut Baja", "73181590", "pengencang ulir");
    expect(kemiripan(a, b)).toEqual({ nilai: 0, alasan: [] });
    const d = c("Susu Cair", "04012010", "susu skim cair");
    expect(kemiripan(a, d).nilai).toBe(kemiripan(d, a).nilai);
  });
});

describe("keadaan kajian", () => {
  const dasar = { tanggal: "2026-09-30", diganti: false, tinjau: false };
  it("berlaku tiga tahun, lalu kedaluwarsa, dan tanda lain didahulukan", () => {
    expect(keadaanKajian(dasar, 3, "2029-09-30")).toBe("berlaku");
    expect(keadaanKajian(dasar, 3, "2029-10-01")).toBe("kedaluwarsa");
    expect(keadaanKajian({ ...dasar, tinjau: true }, 3, "2030-01-01")).toBe("tinjau");
    expect(keadaanKajian({ ...dasar, tinjau: true, diganti: true }, 3, "2027-01-01")).toBe("diganti");
    expect(keadaanKajian({ ...dasar, tanggal: null }, 3, "2027-01-01")).toBe("belum");
    expect(keadaanKajian({ ...dasar, tanggal: null, nomor: "KEP-1" }, 3, "2027-01-01")).toBe("tanpa_tanggal");
    expect(berlakuSampai("2024-02-29", 3)).toBe("2027-02-28");
  });
});

it("AI lokal menolak alamat di luar jaringan sendiri", () => {
  for (const a of ["http://localhost:11434", "http://ollama:11434", "http://10.1.2.3:11434", "http://172.20.0.4", "http://[::1]:1"]) expect(alamatLokal(a), a).toBe(true);
  for (const a of ["https://api.contoh.com", "http://8.8.8.8", "http://172.40.0.1", "ftp://localhost", "http://10.1.2.3.contoh.com", ""]) expect(alamatLokal(a), a).toBe(false);
  expect(rapiPos("190190")).toBe("1901.90");
});

it("ZIP dibuka dengan batas ukuran", () => {
  const data = Buffer.from("halo ".repeat(1000)), m = deflateRawSync(data), nama = Buffer.from("word/document.xml");
  const lokal = Buffer.alloc(30); lokal.writeUInt32LE(0x04034b50, 0); lokal.writeUInt16LE(8, 8); lokal.writeUInt16LE(nama.length, 26);
  const pusat = Buffer.alloc(46); pusat.writeUInt32LE(0x02014b50, 0); pusat.writeUInt16LE(8, 10); pusat.writeUInt32LE(m.length, 20); pusat.writeUInt32LE(data.length, 24); pusat.writeUInt16LE(nama.length, 28);
  const akhir = Buffer.alloc(22); akhir.writeUInt32LE(0x06054b50, 0); akhir.writeUInt16LE(1, 10); akhir.writeUInt32LE(30 + nama.length + m.length, 16);
  const zip = Buffer.concat([lokal, nama, m, pusat, nama, akhir]);
  expect(ukuranBukaZip(zip)).toBe(5000);
  expect(bukaZip(zip, "word/document.xml")[0]!.equals(data)).toBe(true);
  expect(() => bukaZip(zip, "word/document.xml", 100)).toThrow();
  expect(ukuranBukaZip(Buffer.from("bukan zip"))).toBe(0);
});

it("teks DOCX dan XLSX dibaca sekali jalan", () => {
  expect(lepasXml("<w:p><w:r><w:t>Susu &amp; lemak</w:t><w:tab/><w:t>12%</w:t></w:r></w:p><w:p>B</w:p>")).toBe("Susu & lemak\t12%\nB\n");
  expect(lepasXml("<si><t>A</t></si><si><t>B</t></si>")).toBe("A\nB\n");
  expect(lepasXml("&amp;lt;b&gt; &#38;lt; &#x41;")).toBe("&lt;b> &lt; A");
  expect(lepasXml("<scr<script>ipt>x <script")).toBe("ipt>x ");
});
