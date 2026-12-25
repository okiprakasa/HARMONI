import { tanggalSah } from "@/lib/waktu";
import type { Status } from "@/lib/status";

/**
 * Membaca teks yang disalin dari Nadine. Seluruhnya berjalan di perangkat pengguna: teksnya tidak dikirim ke mana pun,
 * dan hasilnya hanya mengisi formulir yang tetap diperiksa sebelum disimpan.
 */
export type BarisDisposisi = { nama: string; kode: string | null; disposisi: string | null; status: string | null; aksi: string | null };
export type Naskah = {
  nomor: string | null; hal: string; id_nadine: string | null; perusahaan: string | null; barang: string | null; ke: Status | null;
  /** Tanggal suratnya. Kartu di tab Disposisi hanya memuat tanggal disposisi, jadi keduanya dipisah. */
  tanggal: string | null; tanggal_disposisi: string | null;
  /** Judulnya dipotong Nadine dengan "... selengkapnya", jadi uraian barangnya belum utuh. */
  terpotong: boolean; email: string | null;
  /** Dari panel Metadata, jadi tanggalnya pasti tanggal surat. */
  rinci?: boolean;
};

const BULAN = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];
const POLA_TANGGAL = String.raw`(\d{1,2})[-/]\s?(\d{1,2})[-/]\s?(\d{4})(?:,?\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?)?`;
const susun = (h: string, b: number, t: string) => { const s = `${t}-${String(b).padStart(2, "0")}-${h.padStart(2, "0")}`; return tanggalSah(s) ? s : null; };

/** Tanggal pertama di teks: 14-10-2026, 14/10/2026, 14 Oktober 2026, atau 14 Okt bila tahunnya diketahui. */
export function cariTanggal(teks: string, tahun?: string): string | null {
  const angka = new RegExp(String.raw`(?<!\d)${POLA_TANGGAL}(?!\d)`).exec(teks);
  if (angka) return susun(angka[1]!, Number(angka[2]), angka[3]!);
  const kata = /(?<![\d/-])(\d{1,2})\s+(jan|feb|mar|apr|mei|jun|jul|agu|agt|sep|okt|nov|des)[a-z]*\.?(?:\s+(\d{4}))?(?![a-z])/i.exec(teks);
  const b = kata ? BULAN.indexOf(kata[2]!.toLowerCase().replace("agt", "agu")) + 1 : 0, t = kata?.[3] ?? tahun;
  return kata && b && t ? susun(kata[1]!, b, t) : null;
}

const KEPALA = /^(tindak lanjut naskah dinas|nama|kementerian\/?\s*lembaga|tanggal|disposisi|status|aksi|tanggal\s\S+|batal|tutup|[\d\s–-]+dari\s+\d+|\d{1,3})$/i;
const STATUS_NADINE = /^(diarsipkan|didisposisikan|disposisi|diteruskan|ditindaklanjuti|dibaca|belum(?:\s\S+)?|sudah(?:\s\S+)?|selesai|proses|diproses|dalam proses|baru|terkirim|diterima|menunggu(?:\s\S+)?)$/i;
const EKOR_STATUS = /^(.+?)\s+(diarsipkan|didisposisikan|diteruskan|ditindaklanjuti|dibaca|belum dibaca|sudah dibaca|selesai|diproses|dalam proses|terkirim)$/i;

export const barisTeks = (teks: string) => teks.split(/[\n\r\t]+/).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
/** Nilai di bawah setiap label, sampai label berikutnya. Label yang tidak dikenal ikut menjadi nilai, jadi daftarnya harus lengkap. */
function pasangan(baris: string[], label: RegExp): [string, string][] {
  const hasil: [string, string[]][] = [];
  for (const b of baris) { const m = label.exec(b); if (m) hasil.push([m[1]!.toLowerCase(), m[2] ? [m[2]] : []]); else hasil.at(-1)?.[1].push(b); }
  return hasil.map(([n, v]) => [n, v.join(" ").trim()]);
}

const LABEL_RIWAYAT = /^(tanggal aksi|pengirim|tujuan|tanggal kirim|status)\s*:?\s*(.*)$/i;
const unit = (s: string) => { const m = /^(.*?)\s*\[([^\]]+)\]$/.exec(s); return { nama: (m?.[1] ?? s).trim(), kode: m?.[2] ?? null }; };
/** Garis waktu "Tindak Lanjut Disposisi" di panel Riwayat. Nadine menaruh yang terbaru di atas, di sini dibalik supaya sama dengan tabelnya. */
function bacaGarisWaktu(teks: string): BarisDisposisi[] {
  const baris: (BarisDisposisi & { pengirim: string })[] = [];
  for (const [nama, nilai] of pasangan(barisTeks(teks).filter((b) => !/^none$/i.test(b)), LABEL_RIWAYAT)) {
    if (nama === "tanggal aksi") { baris.push({ nama: "", kode: null, disposisi: null, status: null, aksi: cariTanggal(nilai), pengirim: "" }); continue; }
    const kini = baris.at(-1);
    if (!kini) continue;
    if (nama === "pengirim") kini.pengirim = nilai.replace(/\s*\([^)]*\)\s*$/, "");
    else if (nama === "tujuan") Object.assign(kini, unit(nilai));
    else if (nama === "tanggal kirim") kini.disposisi = cariTanggal(nilai);
    else kini.status ??= STATUS_NADINE.exec(nilai)?.[0] ?? null;
  }
  const urut = baris.filter((b) => b.nama && b.pengirim && b.disposisi).reverse(), awal = urut[0];
  // Unit teratas hanya muncul sebagai pengirim. Tanggal kirimnya sekaligus saat ia mendisposisikan.
  return awal ? [{ nama: awal.pengirim, kode: "pengirim", disposisi: null, status: null, aksi: awal.disposisi }, ...urut.map(({ pengirim: _, ...b }) => b)] : [];
}

/** Garis waktu di panel Riwayat, atau tabel "Tindak Lanjut Naskah Dinas". Bila keduanya tersalin, yang lebih lengkap yang dipakai. */
export function bacaDisposisi(teks: string): BarisDisposisi[] {
  const garis = bacaGarisWaktu(teks), letak = teks.toLowerCase().lastIndexOf("tindak lanjut naskah dinas");
  const tabel = garis.length && letak < 0 ? [] : bacaTabel(letak < 0 ? teks : teks.slice(letak));
  return garis.length >= tabel.length ? garis : tabel;
}

/** Tabel "Tindak Lanjut Naskah Dinas": nama unit atau orang, tanggal disposisi, status, tanggal aksi. */
function bacaTabel(teks: string): BarisDisposisi[] {
  const sel = teks.replace(new RegExp(POLA_TANGGAL, "g"), "\t$&\t").replace(/(\[BC[^\]]*\])/gi, "$1\t").split(/[\t\n\r]+/).map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s && !KEPALA.test(s)).flatMap((s) => { const m = EKOR_STATUS.exec(s); return m && !STATUS_NADINE.test(s) ? [m[1]!, m[2]!] : [s]; });
  const baris: BarisDisposisi[] = [];
  let kini: BarisDisposisi | null = null;
  for (const s of sel) {
    const t = new RegExp(`^${POLA_TANGGAL}$`).test(s) ? cariTanggal(s) : null;
    if (t) {
      if (!kini) continue;
      if (kini.status) kini.aksi ??= t; else kini.disposisi ??= t;
    } else if (kini && !kini.status && STATUS_NADINE.test(s)) kini.status = s;
    else {
      kini = { ...unit(s), disposisi: null, status: null, aksi: null };
      baris.push(kini);
    }
  }
  // Teks lain yang ikut tersalin di atas tabel dibuang: tabelnya selalu dimulai dari unit berkode.
  const awal = baris.findIndex((b) => b.kode);
  return awal < 0 ? [] : baris.slice(awal).filter((b) => (b.disposisi || b.aksi) && b.nama.length <= 120);
}

/** Tanggal penting dari tabel disposisi. Pelaksana menerima berkas saat Seksi di atasnya bertindak, bukan saat ia mengarsipkannya. */
export function ringkasDisposisi(baris: BarisDisposisi[]) {
  const atas = baris[0];
  if (!atas) return null;
  const letak = baris.findIndex((b) => !b.kode), orang = letak >= 0 ? baris[letak]! : null;
  const seksi = [...(letak >= 0 ? baris.slice(0, letak) : baris)].reverse().find((b) => b.kode && /^seksi\b/i.test(b.nama)) ?? null;
  const diterima = atas.disposisi ?? atas.aksi, disposisi = atas.aksi ?? atas.disposisi;
  const sampai = orang ? (orang.disposisi ?? seksi?.aksi ?? seksi?.disposisi ?? null) : null;
  return { diterima, disposisi, seksi: seksi?.nama ?? null, pelaksana: orang?.nama ?? null, sampai };
}

const NOMOR = /(?<![A-Z0-9/-])((?:[A-Z]{1,6}(?:-[A-Z]{1,6})?)-\d{1,8}(?:\/[A-Z0-9.-]{1,20}){1,6})(?![A-Z0-9/])/i;
/** Nomor surat pemohon bentuknya bebas, misalnya 003/CTH-IMP/XI/2026. Hanya diterima bila mengisi satu baris sendiri. */
const NOMOR_BEBAS = /^(?=.*\d)[A-Z0-9][A-Z0-9.-]*(?:\/[A-Z0-9.-]+){1,8}$/i;
const HAL = /(permohonan|pksi|penetapan klasifikasi|pengujian|uji lab|hasil uji|shpib|permintaan data|data tambahan|penolakan|peninjauan)/i;
const USAHA = String.raw`(?<![A-Za-z])(?:PT|CV|UD|PD|Fa|Firma|Perum|Koperasi)\b\.?\s`;
/** Kegiatan kantor yang menyebut SHPIB, data, atau contoh barang, tetapi bukan penanda status satu berkas. */
const BUKAN_BERKAS = /surat perintah|surat tugas|penerusan|pengembalian|monitoring|usulan|undangan|survei|kuesioner|piket/i;

/** Naskah tentang satu permohonan PKSI. Naskah lain yang ikut tersalin satu halaman tidak perlu ditanyakan. */
export const soalPksi = (hal: string) => /\bpksi\b|penetapan klasifikasi|contoh barang|\bshpib\b|hasil (?:pengujian|uji)|data tambahan/i.test(hal) && !BUKAN_BERKAS.test(hal);
/** Permohonan dari pemohon, bukan surat keluar tentang permohonan itu. */
export const permohonanMasuk = (n: Naskah) => !n.ke && /^\W*permohonan\s+(?:peninjauan\s+)?(?:pksi|penetapan klasifikasi)/i.test(n.hal);

/** Langkah di HARMONI yang sesuai dengan hal naskahnya. Kosong bila naskahnya bukan penanda status. */
export function langkahDariHal(hal: string, nomor: string | null): Status | null {
  if (BUKAN_BERKAS.test(hal)) return null;
  if (/penolakan|ditolak/i.test(hal)) return "ditolak";
  if (/shpib|hasil (?:pengujian|uji)/i.test(hal)) return "hasil_lab";
  if (/pengujian|uji lab/i.test(hal)) return "uji_lab";
  if (/(?:permintaan|kekurangan|kelengkapan).{0,20}data|data tambahan/i.test(hal)) return "permintaan_data";
  if (nomor && /^\W*(?:penyampaian\s+|keputusan\s+)?(?:pksi|penetapan klasifikasi)/i.test(hal)) return "terbit";
  return null;
}
/** Nomor di Nadine adalah nomor suratnya. Nomor PKSI berbeda dan hanya tertulis di dalam keputusan, jadi tidak ditebak. */
export const nomorUntuk = (ke: Status, nomor: string | null) => (ke === "terbit" && !/PKSI/i.test(nomor ?? "") ? null : nomor);

const PISAH = String.raw`\s+(?:-{1,3}|[–—])\s+`;
/** Perusahaan dan barang dari judul seperti "PKSI a.n. PT Contoh -- Keripik Contoh". */
export function uraiHal(hal: string): { perusahaan: string | null; barang: string | null } {
  const m = new RegExp(String.raw`(${USAHA}.+?)(?:${PISAH}(.+)|\s{2,}|$)`, "i").exec(hal);
  return { perusahaan: m?.[1]?.trim() ?? null, barang: m?.[2]?.trim() ?? null };
}
/** "23 Des" di daftar Nadine tidak bertahun. Tahunnya dianggap yang terakhir sudah lewat. */
export const tanggalDekat = (teks: string, hariIni?: string) => {
  const tahun = hariIni?.slice(0, 4), t = cariTanggal(teks, tahun);
  return t && hariIni && t > hariIni ? cariTanggal(teks, String(Number(tahun) - 1)) : t;
};
const susunNaskah = (n: Pick<Naskah, "nomor" | "hal" | "id_nadine"> & Partial<Naskah>): Naskah => ({ tanggal: null, tanggal_disposisi: null, terpotong: false, email: null, ...uraiHal(n.hal), ke: langkahDariHal(n.hal, n.nomor), ...n });

const LABEL_META = /^(urgensi|tanggal|perihal|jenis|sifat|pengirim|tipe ttd|penanda tanganan|lampiran|kode peraturan|klasifikasi|email pengirim|tujuan unit kemenkeu|metadata digital signature|lembar persetujuan|detail nd balasan)\s*:?$/i;
/** Panel "Detail Naskah Dinas", bagian Metadata. Judulnya utuh dan tanggalnya bertahun. */
function bacaMetadata(teks: string): Naskah | null {
  const baris = barisTeks(teks), mulai = baris.findIndex((b) => /^urgensi\s*:?$/i.test(b));
  if (mulai < 0) return null;
  const isi = Object.fromEntries(pasangan(baris.slice(mulai), LABEL_META).reverse()), hal = isi.perihal;
  if (!hal) return null;
  const atas = baris[mulai - 1] ?? "", nomor = NOMOR.exec(atas)?.[1] ?? (NOMOR_BEBAS.test(atas) ? atas : null);
  const usaha = new RegExp(`^${USAHA}`, "i").test(isi.pengirim ?? "") ? isi.pengirim! : null, u = uraiHal(hal);
  return susunNaskah({ nomor: nomor?.toUpperCase() ?? null, hal, id_nadine: null, tanggal: cariTanggal(isi.tanggal ?? ""), perusahaan: u.perusahaan ?? usaha, barang: u.barang, email: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(isi["email pengirim"] ?? "")?.[0] ?? null });
}

const URGENSI = /^(?:(-|\S*\d\S*\/\S+?)\s*)?(?:sangat segera|segera|biasa|penting|rahasia)$/i;
/** Nadine menaruh "[Tembusan]" di depan hal bila naskahnya diterima sebagai tembusan. Itu bukan bagian dari halnya. */
const TEMBUSAN = /^\[tembusan\]\s*/i;
const BUANG = /^(?:content_copy|none|article|selengkapnya|tagnd\b.*|\+\d+ lainnya)$/i;
/** Kartu naskah di daftar Nadine: nomor surat, urgensi, tanggal, hal, unit, lalu "ID: 12345678". Boleh satu halaman sekaligus. */
export function bacaNaskah(teks: string, hariIni?: string): Naskah[] {
  const hasil: Naskah[] = [];
  const potong = (isi: string, id: string | null) => {
    const baris = barisTeks(isi.replace(/content_copy/g, "\n")).filter((b) => !BUANG.test(b));
    // Kepala kartu adalah baris urgensinya. Tanpa itu, baris nomornya, lalu baris yang bunyinya seperti hal naskah.
    const urgensi = baris.findLastIndex((b) => URGENSI.test(b)), bernomor = baris.findLastIndex((b) => NOMOR_BEBAS.test(b));
    let k = urgensi >= 0 ? urgensi : bernomor;
    if (k < 0) k = baris.findIndex((b) => HAL.test(b.replace(NOMOR, ""))) - 1;
    if (k < -1 || (k === -1 && !baris.length)) return;
    const calon = URGENSI.exec(baris[k] ?? "")?.[1] ?? (urgensi > 0 ? baris[k - 1]! : (baris[k] ?? "")), sisa = baris.slice(k + 1);
    const tgl = (sisa[0]?.length ?? 99) <= 24 && cariTanggal(sisa[0]!, "2024") ? sisa.shift()! : "";
    // Baris terakhir sebelum ID selalu nama unit pengirimnya.
    const pengirim = sisa.length > 1 && (id || /^(?:seksi|subdirektorat|subdit|subbagian|direktorat|kantor|balai)\b/i.test(sisa.at(-1)!)) ? sisa.pop()! : "";
    const akhir = sisa.findIndex((b, i) => i > 0 && /^(?:seksi|subdirektorat|subdit|direktorat|kantor|balai|pengirim|tanggal)\b/i.test(b));
    const gabung = (akhir < 0 ? sisa : sisa.slice(0, akhir)).join(" ");
    const nomor = (NOMOR_BEBAS.test(calon) ? calon : NOMOR.exec(`${calon} ${gabung}`)?.[1])?.toUpperCase() ?? null;
    const penuh = gabung.replace(NOMOR_BEBAS.test(calon) ? "\0" : NOMOR, "").trim().replace(TEMBUSAN, ""), hal = penuh.replace(/\s*(?:\.{3}|…)\s*(?:selengkapnya)?$/i, "").slice(0, 600);
    if (!nomor && !HAL.test(hal)) return;
    // Seksi yang meneruskan surat unit di atasnya berarti kartu ini dari tab Disposisi: tanggalnya tanggal disposisi, bukan tanggal surat.
    const disposisi = /^seksi\b/i.test(pengirim) && !/\.\d{4,}\/\d{4}$/.test(nomor ?? ""), tahun = /\/(20\d{2})\b/.exec(nomor ?? "")?.[1];
    hasil.push(susunNaskah({ nomor, hal, id_nadine: id, terpotong: hal !== penuh, ...(disposisi ? { tanggal_disposisi: tanggalDekat(tgl, hariIni) ?? cariTanggal(tgl, tahun) } : { tanggal: tahun ? cariTanggal(tgl, tahun) : tanggalDekat(tgl, hariIni) }) }));
  };
  let lewat = 0;
  for (const m of teks.matchAll(/\bID(?:\s+Nadine)?\s*:?\s*(\d{5,12})(?!\d)/gi)) { potong(teks.slice(lewat, m.index), m[1]!); lewat = m.index + m[0].length; }
  const meta = bacaMetadata(teks);
  if (meta) {
    // Naskah yang sedang dibuka di Nadine yang dimaksud. Daftar di sebelahnya hanya dipakai untuk mengambil ID-nya.
    const kartu = hasil.find((n) => (n.nomor && n.nomor === meta.nomor) || n.hal === meta.hal || (n.terpotong && meta.hal.startsWith(n.hal)));
    return [{ ...meta, rinci: true, id_nadine: kartu?.id_nadine ?? null, tanggal_disposisi: kartu?.tanggal_disposisi ?? null }];
  }
  const sisa = teks.slice(lewat);
  if (!hasil.length) potong(sisa, null);
  else if (hasil.length === 1) {
    const surat = /tanggal\s+(?:surat|naskah)\s*:?\s*([^\n]*\n?[^\n]*)/i.exec(sisa)?.[1];
    if (surat) hasil[0]!.tanggal ??= cariTanggal(surat);
  }
  return hasil.filter((n) => n.hal || n.nomor);
}
/** Naskah dari surat yang dibaca langsung dari berkasnya, supaya dicocokkan dengan cara yang sama. */
export const naskahDariSurat = (s: { nomor?: string; tanggal?: string; hal?: string }): Naskah => susunNaskah({ nomor: s.nomor ?? null, hal: s.hal ?? "", id_nadine: null, tanggal: s.tanggal ?? null });

const kata = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").split(" ").filter((k) => k.length > 2 && !["permohonan", "pksi", "pengujian", "contoh", "barang", "atas", "nama", "hasil"].includes(k)));
/** Berkas yang dimaksud suatu naskah: ID yang sama, atau nama perusahaan dan barang yang sama-sama disebut. Ragu berarti kosong. */
export function cocokkan<T extends { id_nadine: string; nama: string; perusahaan: string; diterima?: string }>(n: Naskah, berkas: T[]): T | null {
  const tepat = berkas.find((b) => b.id_nadine === n.id_nadine);
  if (tepat) return tepat;
  const hal = kata(n.hal), tgl = n.tanggal ?? n.tanggal_disposisi;
  const nilai = berkas.map((b) => {
    const bagian = (s: string) => { const k = [...kata(s)]; return k.length ? k.filter((x) => hal.has(x)).length / k.length : 0; };
    return { b, usaha: bagian(b.perusahaan), barang: bagian(b.nama) };
  // Perusahaan yang sama bisa mengajukan barang lain, atau mengajukan lagi setelah ditolak. Surat yang lebih tua dari permohonannya pasti untuk permohonan lama.
  }).filter((x) => x.usaha >= 0.6 && !(n.barang && !x.barang) && !(tgl && x.b.diterima && tgl < x.b.diterima)).sort((a, c) => c.usaha + c.barang - a.usaha - a.barang);
  const [satu, dua] = nilai;
  if (!satu || (dua && dua.usaha + dua.barang > satu.usaha + satu.barang - 0.2)) return null;
  return satu.b;
}

const rapiNama = (s: string) => s.replace(/,.*$/, "").toLowerCase().replace(/[^\p{L}]+/gu, " ").trim();
/** Orang yang namanya sama setelah gelar dan tanda bacanya diabaikan. Dua orang yang sama-sama cocok berarti kosong. */
export function cocokNama<T extends { nama: string }>(nama: string | null, daftar: T[]): T | null {
  const n = nama && rapiNama(nama);
  const cocok = n ? daftar.filter((d) => rapiNama(d.nama) === n) : [];
  return cocok.length === 1 ? cocok[0]! : null;
}

const rapiSeksi = (s: string) => s.toLowerCase().replace(/\bseksi\b/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Nama seksi di HARMONI yang sama dengan nama di Nadine, dengan atau tanpa kata "Seksi". */
export const cocokSeksi = (nama: string | null, daftar: string[]): string | null => (nama && daftar.find((s) => rapiSeksi(s) === rapiSeksi(nama))) || null;
