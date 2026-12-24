import { tanggalSah } from "@/lib/waktu";
import type { Status } from "@/lib/status";

/**
 * Membaca teks yang disalin dari Nadine. Seluruhnya berjalan di perangkat pengguna: teksnya tidak dikirim ke mana pun,
 * dan hasilnya hanya mengisi formulir yang tetap diperiksa sebelum disimpan.
 */
export type BarisDisposisi = { nama: string; kode: string | null; disposisi: string | null; status: string | null; aksi: string | null };
export type Naskah = { nomor: string | null; hal: string; id_nadine: string | null; tanggal: string | null; perusahaan: string | null; barang: string | null; ke: Status | null };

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

/** Tabel "Tindak Lanjut Naskah Dinas": nama unit atau orang, tanggal disposisi, status, tanggal aksi. */
export function bacaDisposisi(teks: string): BarisDisposisi[] {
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
      const m = /^(.*?)\s*\[([^\]]+)\]$/.exec(s);
      kini = { nama: (m?.[1] ?? s).trim(), kode: m?.[2] ?? null, disposisi: null, status: null, aksi: null };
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
const HAL = /(permohonan|pksi|penetapan klasifikasi|pengujian|uji lab|hasil uji|shpib|permintaan data|data tambahan|penolakan|peninjauan)/i;
const USAHA = String.raw`(?:PT|CV|UD|PD|Fa|Firma|Perum|Koperasi)\b\.?\s`;

/** Langkah di HARMONI yang sesuai dengan hal naskahnya. Kosong bila naskahnya bukan penanda status. */
export function langkahDariHal(hal: string, nomor: string | null): Status | null {
  if (/penolakan|ditolak/i.test(hal)) return "ditolak";
  if (/shpib|hasil (?:pengujian|uji)/i.test(hal)) return "hasil_lab";
  if (/pengujian|uji lab/i.test(hal)) return "uji_lab";
  if (/(?:permintaan|kekurangan|kelengkapan).{0,20}data|data tambahan/i.test(hal)) return "permintaan_data";
  if (nomor && /^\W*(?:penyampaian\s+|keputusan\s+)?(?:pksi|penetapan klasifikasi)/i.test(hal)) return "terbit";
  return null;
}

/** Kartu naskah di daftar Nadine: nomor surat, hal, unit, lalu "ID: 12345678". Boleh beberapa kartu sekaligus. */
export function bacaNaskah(teks: string): Naskah[] {
  const hasil: Naskah[] = [];
  const potong = (isi: string, id: string | null) => {
    const baris = isi.split(/[\n\r\t]+/).map((s) => s.replace(/\s+/g, " ").trim()).filter((s) => s && !/^(TagND|Biasa|Segera|Sangat Segera|Penting|Rahasia|-)\b:?/i.test(s));
    const gabung = baris.join("\n"), nomor = NOMOR.exec(gabung)?.[1]?.toUpperCase() ?? null;
    const awal = baris.findIndex((b) => HAL.test(b.replace(NOMOR, "")));
    if (awal < 0 && !nomor) return;
    let hal = awal < 0 ? "" : baris[awal]!.replace(NOMOR, "").trim();
    // Hal yang panjang bisa terpotong beberapa baris, sampai nama unitnya.
    for (const b of baris.slice(awal + 1)) { if (awal < 0 || /^(seksi|subdirektorat|subdit|direktorat|kantor|balai|pengirim|tanggal|id\b)/i.test(b) || cariTanggal(b) || hal.length > 300) break; hal += ` ${b}`; }
    const usaha = new RegExp(String.raw`(${USAHA}.+?)(?:\s+[-–]\s+(.+)|\s{2,}|$)`, "i").exec(hal);
    const perusahaan = usaha?.[1], barang = usaha?.[2];
    hasil.push({ nomor, hal, id_nadine: id, tanggal: cariTanggal(gabung.replace(nomor ?? "\0", ""), /\/(20\d{2})\b/.exec(nomor ?? "")?.[1]), perusahaan: perusahaan?.trim() ?? null, barang: barang?.trim() ?? null, ke: langkahDariHal(hal, nomor) });
  };
  let lewat = 0;
  for (const m of teks.matchAll(/\bID(?:\s+Nadine)?\s*:?\s*(\d{5,12})\b/gi)) { potong(teks.slice(lewat, m.index), m[1]!); lewat = m.index + m[0].length; }
  const sisa = teks.slice(lewat);
  if (!hasil.length) potong(sisa, null);
  else {
    // Panel rincian di kanan memuat tanggal kirim setelah kartunya.
    const kirim = /tanggal\s+(?:kirim|surat|naskah)\s*:?\s*([^\n]*\n?[^\n]*)/i.exec(sisa)?.[1];
    if (kirim && hasil.length === 1) hasil[0]!.tanggal ??= cariTanggal(kirim);
  }
  return hasil.filter((n) => n.hal || n.nomor);
}

const kata = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").split(" ").filter((k) => k.length > 2 && !["permohonan", "pksi", "pengujian", "contoh", "barang", "atas", "nama", "hasil"].includes(k)));
/** Berkas yang dimaksud suatu naskah: ID yang sama, atau nama perusahaan dan barang yang sama-sama disebut. Ragu berarti kosong. */
export function cocokkan<T extends { id_nadine: string; nama: string; perusahaan: string }>(n: Naskah, berkas: T[]): T | null {
  const tepat = berkas.find((b) => b.id_nadine === n.id_nadine);
  if (tepat) return tepat;
  const hal = kata(n.hal);
  const nilai = berkas.map((b) => {
    const bagian = (s: string) => { const k = [...kata(s)]; return k.length ? k.filter((x) => hal.has(x)).length / k.length : 0; };
    return { b, usaha: bagian(b.perusahaan), barang: bagian(b.nama) };
  }).filter((x) => x.usaha >= 0.6).sort((a, c) => c.usaha + c.barang - a.usaha - a.barang);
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
