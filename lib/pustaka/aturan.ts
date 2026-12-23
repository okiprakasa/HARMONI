import { digitPos } from "@/lib/status";

export type JenisPadanan = "komposisi" | "fungsi" | "bentuk" | "umum";
export type Padanan = { jenis: string; istilah: string; padanan: string[] };
export const JENIS_TAG = {
  pos_hs: "Pos HS", nomor_pksi: "Nomor PKSI", tanggal_pksi: "Tanggal PKSI", shpib: "Nomor SHPIB", kumhs: "KUMHS", komposisi: "Komposisi", fungsi: "Fungsi", bentuk: "Bentuk", istilah: "Istilah",
} as const;
export type JenisTag = keyof typeof JENIS_TAG;
export type UsulanTag = { jenis: JenisTag; nilai: string; kutipan: string };

/** 190190 menjadi 1901.90, 1901 menjadi 19.01. */
export function rapiPos(s: string): string {
  const d = digitPos(s);
  if (d.length === 4) return `${d.slice(0, 2)}.${d.slice(2)}`;
  return [d.slice(0, 4), d.slice(4, 6), d.slice(6, 8)].filter(Boolean).join(".");
}
/** Bab 1 sampai 97 tanpa bab 77. Bab 19 dan 20 dibatasi pos terakhirnya supaya tanggal seperti 2026.08.12 tidak terbaca sebagai pos. */
export function posMasukAkal(s: string): boolean {
  const d = digitPos(s), bab = Number(d.slice(0, 2)), pos = Number(d.slice(2, 4));
  return bab >= 1 && bab <= 97 && bab !== 77 && pos >= 1 && !(bab === 19 && pos > 5) && !(bab === 20 && pos > 9);
}

/** Huruf kecil tanpa tanda baca, diapit spasi, supaya istilah dicocokkan sebagai kata utuh. */
export const ratakan = (s: string) => ` ${s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** Istilah baku yang muncul di teks, lewat namanya sendiri atau salah satu padanannya. */
export function istilahDalam(teks: string, daftar: Padanan[]): { p: Padanan; kata: string }[] {
  const rata = ratakan(teks);
  return daftar.flatMap((p) => {
    const kata = [p.istilah, ...p.padanan].sort((a, b) => b.length - a.length).find((x) => rata.includes(ratakan(x)));
    return kata ? [{ p, kata }] : [];
  });
}

const rapikan = (s: string) => s.replace(/\s+/g, " ").trim();
const kutip = (teks: string, awal: number, panjang: number) => rapikan(teks.slice(Math.max(0, awal - 60), awal + panjang + 60));
const cariKutipan = (teks: string, kata: string) => {
  const i = teks.toLowerCase().indexOf(kata.toLowerCase());
  return i < 0 ? kata : kutip(teks, i, kata.length);
};
// Setiap pengulangan diberi batas dan titik mulai yang jelas, supaya naskah aneh tidak membuat server berhitung berjam-jam.
const NOMOR = /(?<![A-Z0-9.])[A-Z0-9][A-Z0-9.]{0,40}(?:[/-][A-Z0-9.]{1,40}){1,10}/gi;
const BULAN = "januari februari maret april mei juni juli agustus september oktober november desember".split(" ");
const TANGGAL = String.raw`(\d{1,2})(?:\s+(${BULAN.join("|")})\s+|[-/](\d{1,2})[-/])(\d{4})`;
/** 18 Mei 2022 atau 18-05-2022 menjadi 2022-05-18. Kosong bila bukan tanggal yang ada. */
export function bacaTanggal(teks: string): string | null {
  const m = new RegExp(TANGGAL, "i").exec(teks);
  if (!m) return null;
  const b = m[2] ? BULAN.indexOf(m[2].toLowerCase()) + 1 : Number(m[3]), d = new Date(Date.UTC(Number(m[4]), b - 1, Number(m[1])));
  return d.getUTCMonth() === b - 1 && d.getUTCDate() === Number(m[1]) && d.getUTCFullYear() > 1990 ? d.toISOString().slice(0, 10) : null;
}
const tulisTanggal = (s: string) => { const [t, b, h] = s.split("-").map(Number); return `${h} ${BULAN[b! - 1]!.replace(/^./, (x) => x.toUpperCase())} ${t}`; };

const POS = String.raw`(?:\d{4}[. ]\d{2}[. ]\d{2}|\d{4}\.\d{2}|\d{2}\.\d{2}|\d{8}|\d{6}|\d{4})(?![\d%]|[.,]\d)`;
const PEMISAH_POS = String.raw`\s*(?:[,/]\s*(?:dan|atau|serta)?|dan|atau|serta|and|or)\s*`;
const POLA_POS = new RegExp(String.raw`\b(?:sub\s?pos|pos(?:-pos)?(?:\s+tarif)?|HS(?:\s+code)?|heading|subheading)\s*(?:nomor|no\.?|:)?\s*(${POS}(?:${PEMISAH_POS}${POS}){0,30})`, "gi");
const SURAT = String.raw`((?:[A-Z]{1,6}\s?[-/]?\s?)?\d{1,20}[A-Z0-9./-]{0,60})`;
const HURUF_KUM = String.raw`(?:\s*(?:huruf\s*)?\(?[a-d]\b\)?)?`, KATA_KUM = String.raw`(?:nomor|no\.?|angka|butir|KUM[\s-]?HS|GRI|GIR)`;
const POLA_KUM = new RegExp(String.raw`\b(?:KUM[\s-]?HS|GRI|GIR|Menginterpretasi\s+Harmonized\s+System)\)?\s*${KATA_KUM}?\s*([1-6]${HURUF_KUM}(?![\d%]|[.,]\d)(?:(?:\s*(?:,|dan|serta|and|&)){1,2}\s*(?:${KATA_KUM}\s*)?[1-6]${HURUF_KUM}(?![\d%]|[.,]\d)){0,12})`, "gi");

const ANGKA = String.raw`\d{1,3}(?:[.,]\d{1,3})?`;
const POLA_PERSEN = new RegExp(String.raw`(?:(±|<|>|≤|≥|\bmin(?:imal|\b)\.?|\bmaks(?:imal|\b)\.?|\bmax\b\.?|\bkurang\s+dari|\blebih\s+dari)\s*)?(?<![\d.,])(${ANGKA})(?:\s*(?:-|–|sampai|s\.?d\.?)\s*(${ANGKA}))?\s*(?:%|persen\b)`, "gi");
const AWALAN: Record<string, string> = { "kurang dari": "<", "lebih dari": ">", minimal: "min", maksimal: "maks", max: "maks" };
const BUKA = /^(?:(?:dan|serta|dengan|yang|mengandung|mengandungi|kandungan|kadar|komposisi|komposisinya|terdiri|dari|atas|berupa|adalah|barang|produk|bahan|ini|itu|sebesar|sekitar|sebanyak|contains?|containing|and|with|of|ingredients?|composition)(?![\p{L}\p{N}])[\s:=(]*)+/iu;
const TUTUP = /[\s:=(,]+(?:sebesar|sekitar|sebanyak|kadar|adalah)?[\s:=(,]*$/i;
const namaBahan = (s: string) => {
  // Hanya bagian terakhir setelah titik dua atau kata pembuka daftar yang menyebut bahannya.
  const inti = rapikan(s).split(/[:;=]|\b(?:mengandung|terdiri\s+(?:dari|atas)|komposisi|contains?|ingredients?)\b/i).filter((x) => /\p{L}/u.test(x)).at(-1) ?? "";
  const nama = rapikan(inti.replace(/^[^\p{L}]+/u, "").replace(BUKA, "").split(/\s+(?:yang|untuk|sebagai|digunakan|which|for)\s/i)[0]!).replace(TUTUP, "").replace(/[^\p{L}\p{N})]+$/u, "");
  return nama.length >= 3 && nama.length <= 60 && !/bea masuk|\bppn\b|\bpph\b|pajak|tarif|diskon/i.test(nama) ? nama : "";
};
/** Bahan dan kadarnya, baik ditulis "susu skim 60%" maupun "60% susu skim". */
function* bahanBerkadar(teks: string): Generator<{ nama: string; kadar: string; awal: number; panjang: number }> {
  // Koma di antara angka adalah desimal, bukan pemisah bahan.
  for (const butir of teks.matchAll(/(?:(?!\n|;|,(?!\d)|(?<!\d),|(?<!\bmin|\bmaks|\bmax)\.\s|\s(?:dan|serta|and)\s)[\s\S]){1,300}/gi)) {
    const persen = [...butir[0].matchAll(POLA_PERSEN)];
    let lewat = 0;
    for (const [i, m] of persen.entries()) {
      const setelah = m.index + m[0].length, akhir = persen[i + 1]?.index ?? butir[0].length;
      let nama = namaBahan(butir[0].slice(lewat, m.index).slice(-120));
      lewat = setelah;
      if (!nama) { nama = namaBahan(butir[0].slice(setelah, akhir).slice(0, 120)); lewat = akhir; }
      const angka = [m[2]!, m[3]].filter((x): x is string => Boolean(x)).map((x) => x.replace(".", ","));
      if (!nama || angka.some((x) => Number(x.replace(",", ".")) > 100) || angka.every((x) => Number(x.replace(",", ".")) === 0)) continue;
      const kata = m[1]?.toLowerCase().replace(/\s+/g, " ").replace(/\.$/, "") ?? "", awalan = AWALAN[kata] ?? kata;
      yield { nama, kadar: `${awalan && `${awalan} `}${angka.join("-")}%`, awal: butir.index + m.index, panjang: m[0].length };
    }
  }
}

/** Lapis 1: tag dari pola penulisan dan daftar padanan, tanpa AI. */
export function kenaliTag(teks: string, padanan: Padanan[]): UsulanTag[] {
  const hasil = new Map<string, UsulanTag & { n: number }>();
  const tambah = (jenis: JenisTag, nilai: string, kutipan: string) => {
    const kunci = `${jenis}|${nilai.toLowerCase()}`, ada = hasil.get(kunci);
    if (ada) ada.n++;
    else hasil.set(kunci, { jenis, nilai, kutipan: kutipan.slice(0, 200), n: 1 });
  };
  for (const m of teks.matchAll(/(?<![\d.,-])(\d{4}\.\d{2}\.\d{2})(?:\.\d{2})?(?![\d-]|[.,]\d)/g)) if (posMasukAkal(m[1]!)) tambah("pos_hs", m[1]!, kutip(teks, m.index, m[0].length));
  // Penulisan pendek seperti 19.01 baru diterima bila didahului kata yang menunjuk pos tarif.
  for (const m of teks.matchAll(POLA_POS))
    for (const x of m[1]!.matchAll(new RegExp(POS, "g"))) if (posMasukAkal(x[0])) tambah("pos_hs", rapiPos(x[0]), kutip(teks, m.index, m[0].length));
  for (const m of teks.matchAll(NOMOR)) {
    if (!/\d/.test(m[0])) continue;
    const nilai = m[0].toUpperCase().replace(/\.+$/, "");
    if (/PKSI/i.test(m[0])) tambah("nomor_pksi", nilai, kutip(teks, m.index, m[0].length));
    if (/SHPIB/i.test(m[0])) tambah("shpib", nilai, kutip(teks, m.index, m[0].length));
  }
  const surat = (s: string) => s.toUpperCase().replace(/\s+/g, "").replace(/[.,/-]+$/, "");
  const nomorPksi = (m: RegExpMatchArray, nomor: string) => {
    if (!/[/-]/.test(nomor)) return;
    const nilai = surat(nomor);
    tambah("nomor_pksi", nilai, kutip(teks, m.index!, m[0].length));
    const t = bacaTanggal(teks.slice(m.index!, m.index! + m[0].length + 120).replace(/^[\s\S]*?(?=tanggal)/i, "").slice(0, 60));
    if (t) tambah("tanggal_pksi", tulisTanggal(t), kutip(teks, m.index!, m[0].length + 60));
  };
  for (const m of teks.matchAll(new RegExp(String.raw`Penetapan\s+Klasifikasi\s+Sebelum\s+Impor([\s\S]{0,80}?)\bNomor\s*:?\s*${SURAT}`, "gi")))
    // Nomor surat permohonan pemohon bukan nomor penetapannya.
    if (!/permohonan|\bsurat\b|diajukan/i.test(m[1]!) && !/permohonan\s+$/i.test(teks.slice(Math.max(0, m.index - 20), m.index))) nomorPksi(m, m[2]!);
  for (const m of teks.matchAll(new RegExp(String.raw`\bNomor\s*:?\s*${SURAT}\s+(?:tanggal\s+[^\n]{4,30}\s+)?tentang\s+Penetapan\s+Klasifikasi`, "gi"))) nomorPksi(m, m[1]!);
  for (const m of teks.matchAll(new RegExp(String.raw`(?<!permohonan\s)\bPKSI\s+(?:nomor|no\.?)\s*:?\s*${SURAT}`, "gi"))) nomorPksi(m, m[1]!);
  for (const m of teks.matchAll(new RegExp(String.raw`SHPIB\)?\s*(?:tanggal\s+${TANGGAL}\s+)?(?:nomor|no\.?)\s*:?\s*${SURAT}`, "gi"))) tambah("shpib", surat(m[5]!), kutip(teks, m.index, m[0].length));
  for (const m of teks.matchAll(POLA_KUM))
    for (const x of m[1]!.matchAll(/([1-6])\s*(?:huruf\s*)?\(?([a-d]\b)?/gi)) tambah("kumhs", `KUMHS ${x[1]}${x[2] ? `(${x[2].toLowerCase()})` : ""}`, kutip(teks, m.index, m[0].length));
  // Persentase hanya dianggap komposisi bila bahannya dikenal, atau kalimatnya memang menyebut komposisi.
  const dikenal = padanan.filter((p) => p.jenis === "komposisi");
  for (const x of bahanBerkadar(teks)) {
    const baku = istilahDalam(x.nama, dikenal)[0]?.p.istilah;
    if (baku || /komposisi|kandungan|mengandung|terdiri dari|composition|ingredient|contain/i.test(teks.slice(Math.max(0, x.awal - 250), x.awal + x.panjang))) tambah("komposisi", `${baku ?? x.nama.toLowerCase()} ${x.kadar}`, kutip(teks, x.awal, x.panjang));
  }
  for (const { p, kata } of istilahDalam(teks, padanan)) {
    if (p.jenis === "komposisi" && [...hasil.keys()].some((k) => k.startsWith(`komposisi|${p.istilah.toLowerCase()} `))) continue;
    tambah(p.jenis === "umum" ? "istilah" : (p.jenis as JenisTag), p.istilah, cariKutipan(teks, kata));
  }
  // Pos yang lebih rinci sudah mencakup bentuk pendeknya.
  const pos = [...hasil.values()].filter((t) => t.jenis === "pos_hs");
  const berlebih = (t: UsulanTag) => t.jenis === "pos_hs" && pos.some((x) => x !== t && digitPos(x.nilai).length > digitPos(t.nilai).length && digitPos(x.nilai).startsWith(digitPos(t.nilai)));
  const maks: Partial<Record<JenisTag, number>> = { pos_hs: 12, nomor_pksi: 5, tanggal_pksi: 5, shpib: 5, komposisi: 15 };
  const jumlah: Partial<Record<JenisTag, number>> = {};
  return [...hasil.values()].filter((t) => !berlebih(t)).sort((a, b) => b.n - a.n)
    .filter((t) => (jumlah[t.jenis] = (jumlah[t.jenis] ?? 0) + 1) <= (maks[t.jenis] ?? 10))
    .map(({ jenis, nilai, kutipan }) => ({ jenis, nilai, kutipan }));
}

/** Jenis berkas arsip ditebak dari judul yang muncul paling awal. Analis bisa membetulkannya. */
export function tebakJenis(teks: string): "shpib" | "nota_pengantar" | "pksi" | "arsip" {
  const awal = rapikan(teks).slice(0, 1200);
  const calon = ([["shpib", /surat hasil pengujian|laporan hasil uji|^\W*SHPIB\b/i], ["nota_pengantar", /nota pengantar/i], ["arsip", /permohonan penetapan klasifikasi/i], ["pksi", /penetapan klasifikasi sebelum impor/i]] as const)
    .map(([jenis, pola]) => ({ jenis, letak: awal.search(pola) })).filter((x) => x.letak >= 0).sort((a, b) => a.letak - b.letak);
  return calon[0]?.jenis ?? "arsip";
}
export function tebakNama(teks: string, namaBerkas: string): string {
  const m = /(?:nama barang|uraian barang|jenis barang|product name|nama produk)[ \t]*[:\n][ \t]*([^\n]{3,200})/i.exec(teks);
  return rapikan(m?.[1] ?? namaBerkas.replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " ")).slice(0, 300) || "Tanpa nama";
}

export type Ciri = { pos: string; komposisi: string[]; fungsi: string[]; bentuk: string[]; kata: string[] };
const ABAI = new Set("dan atau yang untuk dari dengan pada dalam adalah serta sebagai tidak akan bisa oleh ini itu juga lain per the and for with from contoh barang produk jenis merek tipe kadar sekitar sebesar mengandung terdiri digunakan berupa bahan".split(" "));

export function ciriDari(d: { pos?: string | null; nama: string; lain: (string | null | undefined)[]; tag?: { jenis: string; nilai: string }[] }, padanan: Padanan[]): Ciri {
  const tag = d.tag ?? [], semua = [d.nama, ...d.lain, ...tag.filter((t) => ["komposisi", "fungsi", "bentuk", "istilah"].includes(t.jenis)).map((t) => t.nilai)].filter(Boolean).join("\n");
  const ada = istilahDalam(semua, padanan), dari = (j: string) => ada.filter((x) => x.p.jenis === j).map((x) => x.p.istilah);
  const pos = digitPos(d.pos ?? "") || digitPos(tag.find((t) => t.jenis === "pos_hs")?.nilai ?? "");
  const kata = [...new Set(ratakan(semua).trim().split(" ").filter((k) => k.length > 3 && !/^\d/.test(k) && !ABAI.has(k)))].slice(0, 40);
  return { pos, komposisi: dari("komposisi"), fungsi: dari("fungsi"), bentuk: dari("bentuk"), kata };
}

const irisan = (a: string[], b: string[]) => a.filter((x) => b.includes(x));
const sebut = (d: string[]) => (d.length < 3 ? d.join(" dan ") : `${d.slice(0, -1).join(", ")}, dan ${d.at(-1)}`);

/** Nilai 0 sampai 100 beserta alasannya. Yang tidak punya alasan tidak pernah ditampilkan sebagai serupa. */
export function kemiripan(a: Ciri, b: Ciri): { nilai: number; alasan: string[] } {
  const alasan: string[] = [];
  let nilai = 0;
  if (a.pos.length >= 6 && a.pos.slice(0, 6) === b.pos.slice(0, 6)) { nilai += 35; alasan.push(`pos ${rapiPos(a.pos.slice(0, 6))} sama`); }
  else if (a.pos.length >= 4 && a.pos.slice(0, 4) === b.pos.slice(0, 4)) { nilai += 25; alasan.push(`pos ${rapiPos(a.pos.slice(0, 4))} sama`); }
  const bahan = irisan(a.komposisi, b.komposisi);
  if (bahan.length) { nilai += 30 * Math.min(1, (bahan.length + 0.5) / Math.max(1, Math.min(a.komposisi.length, b.komposisi.length) + 0.5)) * Math.min(1, 0.6 + 0.2 * bahan.length); alasan.push(`sama-sama mengandung ${sebut(bahan.slice(0, 5))}`); }
  const fungsi = irisan(a.fungsi, b.fungsi);
  if (fungsi.length) { nilai += 15; alasan.push(`fungsi sama: ${sebut(fungsi.slice(0, 3))}`); }
  const bentuk = irisan(a.bentuk, b.bentuk);
  if (bentuk.length) { nilai += 5; alasan.push(`bentuk sama: ${sebut(bentuk.slice(0, 3))}`); }
  const sudah = ratakan([...bahan, ...fungsi, ...bentuk].join(" "));
  const kata = irisan(a.kata, b.kata).filter((k) => !sudah.includes(` ${k} `));
  if (kata.length) { nilai += 15 * Math.min(1, kata.length / Math.max(3, Math.min(a.kata.length, b.kata.length) / 2)); alasan.push(`kata yang sama: ${sebut(kata.slice(0, 4))}`); }
  return { nilai: Math.round(nilai), alasan };
}

export type Keadaan = "belum" | "tanpa_tanggal" | "berlaku" | "kedaluwarsa" | "diganti" | "tinjau";
export const NAMA_KEADAAN: Record<Keadaan, string> = { belum: "Belum ada PKSI", tanpa_tanggal: "Tanggal PKSI belum diisi", berlaku: "Berlaku", kedaluwarsa: "Kedaluwarsa", diganti: "Diganti", tinjau: "Perlu ditinjau" };
/** Hari terakhir berlaku. 29 Februari jatuh ke 28 Februari bila tahunnya bukan kabisat. */
export function berlakuSampai(tanggal: string, tahun: number): string {
  const [t, b, h] = tanggal.split("-").map(Number) as [number, number, number];
  const d = new Date(Date.UTC(t + tahun, b - 1, h));
  if (d.getUTCMonth() !== b - 1) d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}
/** Yang paling perlu diwaspadai menang: diganti, lalu perlu ditinjau, lalu kedaluwarsa. */
export function keadaanKajian(d: { nomor?: string | null; tanggal: string | null; diganti: boolean; tinjau: boolean }, tahun: number, kini: string): Keadaan {
  if (d.diganti) return "diganti";
  if (d.tinjau) return "tinjau";
  if (!d.tanggal) return d.nomor ? "tanpa_tanggal" : "belum";
  return kini > berlakuSampai(d.tanggal, tahun) ? "kedaluwarsa" : "berlaku";
}
