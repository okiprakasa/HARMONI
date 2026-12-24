import { cariTanggal } from "./nadine";

/** Label di formulir Lampiran huruf A PMK 194/PMK.04/2016, dengan kelonggaran untuk hasil pindai. */
const LABEL: [string, RegExp][] = [
  ["perusahaan", /nama\s+perusahaan/i], ["npwp", /nomor\s+pokok\s+wajib\s+pajak|\bNPWP\b/i], ["alamat", /alamat\s+perusahaan/i], ["kontak", /telp\.?\s*\/\s*fax\s*\/?\s*e?-?mail|telepon\s*\/\s*faks?/i],
  ["nomor_identitas", /nomor\s+identitas/i], ["aju", /nomor\s+aju/i], ["tanggal", /^\s*tanggal\s*(?=:)/im], ["nama_barang", /uraian\s+barang/i], ["merek", /mere?k\s*(?:dan|\/|&)?\s*tipe\s*\/?\s*model|mere?k\s*(?=:)/i],
  ["data_pendukung", /data\s+pendukung/i], ["contoh", /contoh\s+barang/i], ["pelabuhan", /rencana\s+pelabuhan\s+pemasukan/i], ["uraian", /penjelasan\s+mengenai\s+barang/i], ["pos_pendapat", /pendapat\s+pos\s+tarif/i],
  ["pib", /saat\s+ini\s+barang\s+sedang\s+diajukan/i], ["keberatan", /saat\s+ini\s+barang\s+sedang\s+dalam/i], ["akhir", /dengan\s+ini\s+saya\s+menyatakan|yang\s+dapat\s+dihubungi|dengan\s+ini\s+mengajukan/i],
];
const rapi = (s: string) => s.replace(/\s+/g, " ").trim();
const kosong = (s: string) => !/[\p{L}\p{N}]{2}/u.test(s) || /^[.\s()\d]+$/.test(s.replace(/\(\d+\)/g, "."));

/** Isian yang terbaca dari teks formulir permohonan. Yang tidak ditemukan tidak disebut, sehingga isian lain tidak tertimpa kosong. */
export function bacaPermohonan(teks: string): Record<string, string> {
  if (!/klasifikasi/i.test(teks)) return {};
  const letak = LABEL.flatMap(([nama, pola]) => { const m = pola.exec(teks); return m ? [{ nama, awal: m.index, akhir: m.index + m[0].length }] : []; }).sort((a, b) => a.awal - b.awal);
  const bagian = (nama: string, maks: number): string => {
    const i = letak.findIndex((l) => l.nama === nama);
    if (i < 0) return "";
    const batas = letak.slice(i + 1).find((l) => l.awal >= letak[i]!.akhir)?.awal ?? teks.length;
    return teks.slice(letak[i]!.akhir, Math.min(batas, letak[i]!.akhir + maks));
  };
  // Nilainya dimulai setelah titik dua. Dua spasi berarti kolom lain di sebelahnya.
  const nilai = (nama: string, maks: number, banyakBaris = false) => {
    const isi = bagian(nama, maks).replace(/^[^:;\n]{0,140}[:;]/, "").replace(/^\s+/, "");
    const hasil = rapi(banyakBaris ? isi : (isi.split(/\n| {2}|\t/)[0] ?? ""));
    return kosong(hasil) ? "" : hasil;
  };
  const o: Record<string, string> = {};
  const isi = (nama: string, v: string | null | undefined) => { if (v) o[nama] = v; };
  isi("perusahaan", nilai("perusahaan", 200));
  isi("alamat", nilai("alamat", 400));
  isi("nama_barang", nilai("nama_barang", 500, true).slice(0, 500));
  isi("merek", nilai("merek", 300));
  isi("data_pendukung", nilai("data_pendukung", 500).replace(/^\([^)]*\)\s*:?\s*/, ""));
  isi("pelabuhan", nilai("pelabuhan", 200));
  isi("uraian", nilai("uraian", 5000, true).slice(0, 5000));
  const npwp = /(?<!\d)(\d{2}[.\s]?\d{3}[.\s]?\d{3}[.\s]?\d[-.\s]?\d{3}[.\s]?\d{3}|\d{16}|\d{4}\s\d{4}\s\d{4}\s\d{4})(?!\d)/.exec(teks.slice(Math.max(0, (letak.find((l) => l.nama === "npwp")?.awal ?? 0) - 50)));
  if (letak.some((l) => l.nama === "npwp")) isi("npwp", npwp?.[1]?.replace(/\D/g, ""));
  isi("email", /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(teks)?.[0]);
  const kontak = letak.find((l) => l.nama === "kontak")?.akhir ?? -1;
  isi("telepon", /(?:\+62|\(?0\d{2,3}\)?)[\s-]?\d[\d\s-]{5,12}\d/.exec(kontak < 0 ? "" : teks.slice(kontak, kontak + 300))?.[0]?.trim());
  const identitas = nilai("nomor_identitas", 200);
  if (/\d/.test(identitas) && identitas.length <= 60) isi("nomor_identitas", identitas);
  const pos = /\d{4}[.\s]?\d{2}[.\s]?\d{2}|\d{4}[.\s]?\d{2}|\d{2}[.]?\d{2}/.exec(bagian("pos_pendapat", 120))?.[0].replace(/\D/g, "");
  isi("pos_pendapat", pos);
  isi("tanggal_surat", cariTanggal(bagian("tanggal", 80)) ?? undefined);
  return o;
}

/** Nomor dan tanggal dari kepala surat dinas, ND, SHPIB, atau PKSI. */
export function bacaSurat(teks: string): { nomor?: string; tanggal?: string; pos_tetap?: string } {
  const awal = teks.slice(0, 4000), o: { nomor?: string; tanggal?: string; pos_tetap?: string } = {};
  const m = /\bnomor\s*[:.]?\s*((?:[A-Z]{1,10}\s?[-–.]\s?)*[A-Z0-9]{1,12}(?:\s?[/-]\s?[A-Z0-9.]{1,20}){1,7})/i.exec(awal);
  if (m) o.nomor = m[1]!.replace(/\s*([/–-])\s*/g, "$1").trim().toUpperCase();
  // Tanggal yang diberi label didahulukan. Tanpa label, diambil dari baris kepala surat.
  const label = /\btanggal\s*[:.]?\s*([^\n]{6,40})/gi;
  let t: string | null = null;
  for (const x of awal.matchAll(label)) if ((t = cariTanggal(x[1]!))) break;
  t ??= cariTanggal(awal);
  if (t) o.tanggal = t;
  const pos = /pos\s+tarif\D{0,40}(\d{4}\.\d{2}\.\d{2})/i.exec(teks)?.[1];
  if (pos) o.pos_tetap = pos;
  return o;
}
