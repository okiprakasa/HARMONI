import { barisTeks, cariTanggal, tanggalDekat } from "./nadine";

/**
 * Membaca kartu naskah dan isi surat untuk Topik. Murni, tanpa jaringan. Salinan dari Nadine dibaca di perangkat pengguna,
 * dan naskah yang bertanda rahasia atau terbatas dibuang sebelum ditampilkan.
 */
export const JENIS_NASKAH = {
  undangan: "Undangan", jadwal: "Perubahan jadwal", permintaan: "Permintaan", hasil: "Hasil", tanggapan: "Tanggapan", aturan: "Aturan", lain: "Lainnya",
} as const;
export type JenisNaskah = keyof typeof JENIS_NASKAH;
export type AsalNaskah = "masuk" | "keluar";
export type KartuNaskah = { nomor: string | null; hal: string; jenis: JenisNaskah; asal: AsalNaskah; urgensi: string | null; tanggal: string | null; id_nadine: string | null; tag: string[] };

/** Urutannya menentukan: undangan rapat pembahasan hasil tetap undangan, dan tanggapan atas permintaan tetap tanggapan. */
const POLA: [JenisNaskah, RegExp][] = [
  ["jadwal", /(?:perubahan|penyesuaian|ralat|penundaan|pembatalan|penjadwalan ulang)\s+(?:atas\s+)?(?:jadwal|waktu|tempat|tanggal|hari|undangan|rapat|pelaksanaan|kegiatan)|penjadwalan ulang|reschedule/i],
  ["undangan", /undangan|panggilan rapat/i],
  ["tanggapan", /tanggapan|jawaban|balasan/i],
  ["permintaan", /permintaan|permohonan|mohon\b|usulan nama|penugasan/i],
  ["hasil", /hasil|notulen?|notula|risalah|kesimpulan|laporan|berita acara/i],
  ["aturan", /peraturan|keputusan|rancangan|surat edaran|petunjuk (?:teknis|pelaksanaan)|pedoman/i],
];
/** Kata pembuka hal naskah lebih menentukan daripada kata di tengahnya. */
export function jenisNaskah(hal: string): JenisNaskah {
  const awal = hal.replace(/^\W*(?:(?:penyampaian|pengiriman|penerusan|tindak lanjut|re)\b\s*:?\s*)+/i, "");
  if (POLA[0]![1].test(hal)) return "jadwal";
  return (POLA.find(([, p]) => { const m = p.exec(awal); return m?.index === 0; }) ?? POLA.find(([, p]) => p.test(hal)))?.[0] ?? "lain";
}

const TINGKAT = "sangat segera|segera|biasa|penting";
const KEPALA = new RegExp(String.raw`^(?:(-|(?=.*\d)(?=.*/)\S.{2,99}?)\s+)?(${TINGKAT})$`, "i");
/** Tanda gembok Nadine kadang ikut tersalin sebagai nama ikonnya. */
const TERTUTUP = /^(?:(?:sangat\s+)?rahasia|terbatas|konfidensial|lock(?:_\w+)?|enhanced_encryption)$/i;
const TERTUTUP_DI_KEPALA = /(?:^|\s)(?:(?:sangat\s+)?rahasia|terbatas|konfidensial)$/i;
const TERTUTUP_DI_DEPAN = /^(?:(?:(?:sangat\s+)?rahasia|terbatas|konfidensial)\s)/i;
/** Nama ikon gembok di awal atau ujung baris, dan kata rahasia yang sebaris dengan urgensinya, dijadikan baris sendiri. */
const SEBARIS: [RegExp, string][] = [
  [/^(lock(?:_[a-z_]+)?|enhanced_encryption)(?=[\sA-Z\d-])\s*/, "$1\n"], [/(?<=[\s\d])\s*(lock(?:_[a-z_]+)?|enhanced_encryption)$/, "\n$1"],
  [new RegExp(String.raw`^((?:sangat\s+)?rahasia|terbatas|konfidensial)\s+(${TINGKAT})$`, "i"), "$1\n$2"], [new RegExp(String.raw`^(${TINGKAT})\s+((?:sangat\s+)?rahasia|terbatas|konfidensial)$`, "i"), "$1\n$2"],
];
const barisKartu = (teks: string) => barisTeks(teks).flatMap((b) => barisTeks(SEBARIS.reduce((s, [p, g]) => s.replace(p, g), b)));
const BUKAN_ISI = /^(?:content_copy|none|article|selengkapnya|\d{1,3}|check_box\w*|star\w*|more_vert)$/i;
const NOMOR_KARTU = /^(?=.*\d)(?=.*\/)[A-Z0-9][A-Z0-9 ./()_-]{3,99}$/i;
const POTONG = /\s*(?:\.{3}|…)\s*(?:selengkapnya)?$/i;

/** "23 Des" tidak bertahun. Bila nomornya bertahun lebih lama, tahun nomornya yang dipakai, kecuali di awal tahun karena bisa berarti tahun berikutnya. */
function tanggalKartu(teks: string, nomor: string | null, hariIni: string): string | null {
  const dekat = tanggalDekat(teks, hariIni), tahun = /\/(20\d{2})(?!\d)/.exec(nomor ?? "")?.[1];
  if (!dekat || !tahun || /\d{4}/.test(teks) || tahun >= dekat.slice(0, 4)) return dekat;
  return Number(dekat.slice(5, 7)) <= 2 ? null : cariTanggal(teks, tahun);
}

/** Kartu di daftar Nadine beserta tagnya. Tag tertulis setelah ID, jadi letaknya di awal potongan berikutnya. */
export function bacaKartu(teks: string, hariIni: string, asal: AsalNaskah = "masuk"): { kartu: KartuNaskah[]; tertutup: number; tagTersisa: number } {
  const id = [...teks.matchAll(/\bID(?:\s+Nadine)?\s*:\s*(\d{5,12})(?!\d)/gi)], kartu: KartuNaskah[] = [];
  let lewat = 0, tertutup = 0, tagTersisa = 0;
  // Pada kartu yang dibuang, tagnya ikut dibuang.
  let kini: KartuNaskah | null = null;
  for (const [i, m] of [...id, null].entries()) {
    const baris = barisKartu(teks.slice(lewat, m?.index).replace(/content_copy/g, "\n")).filter((b) => !BUKAN_ISI.test(b));
    lewat = m ? m.index + m[0].length : teks.length;
    // Tag bisa saja bernama "Penting" atau "Segera", jadi kepala kartu dikenali dari tanggal di bawahnya.
    const bertanggal = (k: number) => { const b = baris[k + 1]; return Boolean(b && b.length <= 24 && cariTanggal(b, "2024")); };
    const tingkat = baris.flatMap((b, k) => (KEPALA.test(b) || TERTUTUP_DI_KEPALA.test(b) || TERTUTUP.test(b) ? [k] : []));
    const k = m ? (tingkat.findLast(bertanggal) ?? tingkat.at(-1) ?? baris.findLastIndex((b, j) => NOMOR_KARTU.test(b) && bertanggal(j))) : baris.length;
    const kepala = KEPALA.exec(baris[k] ?? ""), sendiri = Boolean(kepala && !kepala[1]) || TERTUTUP.test(baris[k] ?? "");
    const adaNomor = m !== null && sendiri && k > 0 && (NOMOR_KARTU.test(baris[k - 1]!) || baris[k - 1] === "-");
    const letakTag = i ? baris.slice(0, Math.max(0, k)).findIndex((b) => /^tagnd\b/i.test(b)) : -1;
    // Tanda gembok bisa tersalin di atas nomor atau di antara nomor dan urgensi, jadi kepala kartu ditelusuri ke atas.
    let awal = Math.max(0, k), cariNomor = m !== null && sendiri;
    for (; m && awal > letakTag + 1; awal--) {
      const b = baris[awal - 1]!;
      if (TERTUTUP.test(b)) continue;
      if (cariNomor && (NOMOR_KARTU.test(b) || b === "-")) cariNomor = false;
      else if (!(cariNomor && TERTUTUP.test(baris[k]!) && KEPALA.test(b))) break;
    }
    // Gembok sebelum tag, atau tepat sesudah ID terakhir, milik kartu sebelumnya.
    if (kini && (letakTag >= 0 ? baris.slice(0, letakTag).some((b) => TERTUTUP.test(b)) : !m && TERTUTUP.test(baris[0] ?? ""))) { kartu.pop(); kini = null; tertutup++; }
    // Tag bernama sama dengan tanda rahasia tidak bisa dibedakan dari gembok kartu berikutnya, jadi dianggap gembok.
    const gembok = baris.findIndex((b, j) => j > letakTag && TERTUTUP.test(b));
    if (letakTag >= 0) {
      const akhir = gembok < 0 ? awal : Math.min(awal, gembok), sisa = [baris[letakTag]!.replace(/^tagnd\s*:?\s*/i, ""), ...baris.slice(letakTag + 1, akhir)].filter(Boolean);
      const lebih = sisa.findIndex((b) => /^\+\s*\d+\s*lainnya$/i.test(b)), tag = (lebih < 0 ? sisa : sisa.slice(0, lebih)).filter((b) => b.length <= 60).slice(0, 12);
      if (kini) { kini.tag = [...new Set(tag)]; if (lebih >= 0) tagTersisa++; }
    }
    kini = null;
    if (!m || k < 0) continue;
    // Tanda rahasia dicari di seluruh kartunya sendiri, bukan hanya di baris urgensinya.
    if (gembok >= 0 || baris.slice(awal, k + (bertanggal(k) ? 2 : 1)).some((b) => TERTUTUP_DI_KEPALA.test(b) || TERTUTUP_DI_DEPAN.test(b))) { tertutup++; continue; }
    const calon = adaNomor ? baris[k - 1]! : (kepala?.[1] ?? (kepala ? "" : baris[k]!)), nomor = calon && calon !== "-" ? calon.toUpperCase() : null;
    const isi = baris.slice(k + 1), tgl = bertanggal(k) ? isi.shift()! : "";
    if (isi.length > 1) isi.pop(); // baris terakhir sebelum ID selalu nama unit pengirimnya
    const hal = isi.join(" ").replace(POTONG, "").trim().slice(0, 600);
    if (!hal) continue;
    kini = { nomor, hal, jenis: jenisNaskah(hal), asal, urgensi: kepala?.[2] ?? null, tanggal: tgl ? tanggalKartu(tgl, nomor, hariIni) : null, id_nadine: m[1]!, tag: [] };
    kartu.push(kini);
  }
  return { kartu: gabungKartu(kartu), tertutup, tagTersisa };
}

/** Nomor yang sama selalu satu naskah, walau sampai lewat dua disposisi dan ID-nya berbeda. */
export const kunciNaskah = (nomor: string | null, id: string | null) => (nomor ? nomor.toUpperCase().replace(/\s+/g, "") : `ID:${id ?? ""}`);
function gabungKartu(kartu: KartuNaskah[]): KartuNaskah[] {
  const ada = new Map<string, KartuNaskah>();
  for (const k of kartu) {
    const kunci = kunciNaskah(k.nomor, k.id_nadine), lama = ada.get(kunci);
    if (lama) lama.tag = [...new Set([...lama.tag, ...k.tag])];
    else ada.set(kunci, k);
  }
  return [...ada.values()];
}

/** TOPIK_A, "Topik A", dan topik-a dianggap satu nama. */
export const rapiTag = (s: string) => s.toLowerCase().replace(/[\s_-]+/g, "");
/** Kartu per tag, yang terbanyak di atas. Satu naskah boleh ada di beberapa tag. */
export function kelompokTag(kartu: KartuNaskah[]): { nama: string; kartu: KartuNaskah[] }[] {
  const ada = new Map<string, { nama: string; kartu: KartuNaskah[] }>();
  for (const k of kartu) for (const t of new Map(k.tag.map((x) => [rapiTag(x), x])).entries()) {
    const g = ada.get(t[0]) ?? { nama: t[1], kartu: [] };
    g.kartu.push(k); ada.set(t[0], g);
  }
  return [...ada.values()].sort((a, b) => b.kartu.length - a.kartu.length || a.nama.localeCompare(b.nama));
}

const UMUM = new Set(["undangan", "rapat", "perubahan", "jadwal", "waktu", "tempat", "penundaan", "pembatalan", "ralat", "penjadwalan", "ulang", "penyesuaian", "pembahasan", "pelaksanaan", "kegiatan", "terkait", "tentang", "mengenai", "dalam", "rangka", "atas", "dan", "yang", "untuk", "dengan", "hari", "tanggal"]);
const kata = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").split(" ").filter((k) => k.length > 2 && !UMUM.has(k)));
const REVISI = /\((?:REVS?|REVISI)\.?\s*\d*\)$/;
type Pokok = { id: string; kunci: string; hal: string; jenis: string; tanggal: string | null; rujukan: string[] };
/**
 * Naskah yang sudah diganti naskah lain di topik yang sama. "pasti" bila nomornya disebut atau nomornya direvisi,
 * selain itu hanya dugaan dari judul yang mirip dan tanggal yang lebih baru.
 */
export function yangDiganti(naskah: Pokok[]): Map<string, { oleh: string; pasti: boolean }> {
  const hasil = new Map<string, { oleh: string; pasti: boolean }>();
  for (const n of naskah) {
    if (REVISI.test(n.kunci)) { const dasar = naskah.find((x) => x.kunci === n.kunci.replace(REVISI, "")); if (dasar) hasil.set(dasar.id, { oleh: n.id, pasti: true }); }
    if (n.jenis !== "jadwal") continue;
    const undangan = naskah.filter((x) => x.id !== n.id && x.jenis === "undangan"), disebut = undangan.filter((x) => n.rujukan.some((r) => kunciNaskah(r, null) === x.kunci));
    if (disebut.length) { for (const x of disebut) hasil.set(x.id, { oleh: n.id, pasti: true }); continue; }
    const pokok = kata(n.hal);
    const mirip = undangan.filter((x) => x.tanggal && n.tanggal && x.tanggal <= n.tanggal).map((x) => { const k = [...kata(x.hal)]; return { x, nilai: k.length > 1 ? k.filter((y) => pokok.has(y)).length / k.length : 0 }; })
      .filter((y) => y.nilai >= 0.7).sort((a, b) => b.nilai - a.nilai || (b.x.tanggal ?? "").localeCompare(a.x.tanggal ?? ""));
    // Dua undangan yang sama miripnya berarti ragu, kecuali salah satunya lebih baru.
    if (mirip[0] && !hasil.has(mirip[0].x.id) && !(mirip[1]?.nilai === mirip[0].nilai && mirip[1].x.tanggal === mirip[0].x.tanggal)) hasil.set(mirip[0].x.id, { oleh: n.id, pasti: false });
  }
  return hasil;
}

export type UsulTindak = { isi: string; pelaku: string | null; tenggat: string | null };
export type IsiNaskah = { tertutup: boolean; nomor: string | null; rujukan: string[]; tindak: UsulTindak[] };
const NOMOR_SURAT = /(?<![A-Z0-9/-])((?:[A-Z]{1,6}(?:-[A-Z]{1,6})?)-\d{1,8}(?:\/[A-Z0-9.-]{1,20}){1,6})(?![A-Z0-9/])/gi;
const SIFAT_TERTUTUP = /^[ \t]*(?:sifat|klasifikasi keamanan|tingkat keamanan)[ \t]*:?[ \t]*(?:[^\n]{0,30}\b)?(?:rahasia|terbatas|konfidensial)\b|^[ \t]*(?:sangat[ \t]+)?(?:rahasia|terbatas)[ \t]*$/im;
/** Naskah yang di kepalanya tertulis rahasia atau terbatas. */
export const naskahTertutup = (teks: string) => SIFAT_TERTUTUP.test(teks.slice(0, 4000));

const UNIT = /^(?:direktorat|dit\.|subdirektorat|subdit|seksi|bagian|biro|sekretariat|kementerian|kemen\w+|badan|balai|kantor|kanwil|pusat|tim|inspektorat|lembaga|dinas|pt\b|asosiasi|perwakilan|bpdp|blbc|pelaksana|kepala|para\b|seluruh|masing-masing|[A-Z]{2,}\b)/i;
const TUGAS = /^(.{2,140}?)\s+(?:akan|agar(?:\s+dapat)?|diminta(?:\s+(?:untuk|agar))?|perlu|wajib|harus|dimohon(?:\s+(?:untuk|agar))?|berkewajiban)\s+((?:segera\s+)?(?:me|ber|di)\p{L}{3,}.{5,})$/iu;
const MINTA = /\b(?:mohon|diminta|dimohon)\b(?:\s+(?:bantuan|kesediaan|kiranya|perkenan)\s+\S+)?(?:\s+(?:agar|untuk|kiranya|dapat|saudara|bapak\/ibu))*\s+((?:me|ber|di)\p{L}{3,}.{8,})$/iu;
const TENGGAT = /(?:paling\s+(?:lambat|lama)|selambat[\s-]*lambatnya|batas\s+(?:waktu|akhir)|sebelum|tenggat|sampai\s+dengan)\b(.{0,80})/i;
/** Baris yang terpotong lebar halaman disambung lagi, lalu dipisah per butir dan per kalimat. */
function kalimat(teks: string): string[] {
  const butir: string[] = [];
  for (const b of teks.split("\n")) {
    const t = b.replace(/\s+/g, " ").trim();
    if (!t) { butir.push(""); continue; }
    const baru = /^(?:\(?(?:\d{1,2}|[a-z])[.)]|[-•●▪–])\s+(.*)$/i.exec(t);
    if (baru || !butir.length || !butir.at(-1)) butir.push(baru?.[1] ?? t); else butir[butir.length - 1] += ` ${t}`;
  }
  return butir.filter(Boolean).flatMap((b) => b.split(/(?<=[^\d.\s]{3}[.;])\s+(?=\p{Lu})/u)).map((s) => s.replace(/[;,.]\s*(?:dan|serta)?\s*$/i, "").trim()).filter((s) => s.length >= 15);
}

/** Nomor surat yang dirujuk dan usulan tindak lanjut dari isi surat. Semuanya usulan yang diperiksa dulu, dan yang meragukan tidak diusulkan. */
export function bacaIsiNaskah(teks: string): IsiNaskah {
  if (naskahTertutup(teks)) return { tertutup: true, nomor: null, rujukan: [], tindak: [] };
  const nomor = /^[ \t]*nomor[ \t]*:?[ \t]*(\S*\d\S*\/\S+)/im.exec(teks.slice(0, 4000))?.[1]?.toUpperCase() ?? null;
  const rujukan = [...new Set([...teks.matchAll(NOMOR_SURAT)].map((m) => m[1]!.toUpperCase().replace(/[.-]+$/, "")))].filter((n) => n !== nomor).slice(0, 30);
  const tindak = new Map<string, UsulTindak>();
  for (const k of kalimat(teks)) {
    const batas = TENGGAT.exec(k)?.[1], tenggat = batas ? cariTanggal(batas) : null, m = TUGAS.exec(k);
    const awal = m?.[1]?.replace(/^(?:bahwa|selanjutnya|untuk itu|oleh karena itu|sehubungan dengan hal tersebut),?\s+/i, "").trim() ?? "", pelaku = UNIT.test(awal) && awal.length <= 90 && !/[,;:]\s/.test(awal) ? awal : null;
    const isi = pelaku ? m![2]! : MINTA.exec(k)?.[1] ?? (tenggat ? k : null);
    if (!isi || isi.length > 600) continue;
    const rapi = isi[0]!.toUpperCase() + isi.slice(1);
    if (!tindak.has(rapi)) tindak.set(rapi, { isi: rapi, pelaku, tenggat });
  }
  return { tertutup: false, nomor, rujukan, tindak: [...tindak.values()].slice(0, 20) };
}

/** Sisa hari kalender sampai tenggat, dalam kata. Warnanya hanya penguat. */
export function tandaTenggat(tenggat: string, hariIni: string): { teks: string; gaya: "lewat" | "mendekati" | "biasa" } {
  const sisa = Math.round((Date.parse(tenggat) - Date.parse(hariIni)) / 86_400_000);
  if (sisa < 0) return { teks: `Lewat ${-sisa} hari`, gaya: "lewat" };
  return { teks: sisa === 0 ? "Hari ini" : sisa === 1 ? "Besok" : `${sisa} hari lagi`, gaya: sisa <= 3 ? "mendekati" : "biasa" };
}
