import { execFile } from "node:child_process";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { bukaZip } from "@/lib/zip";

const jalankan = promisify(execFile);
/** Alat pembaca tidak menerima rahasia aplikasi, dan berhenti sendiri bila berkasnya bermasalah. */
const alat = async (nama: string, arg: string[], detik = 60) =>
  (await jalankan(nama, arg, { timeout: detik * 1000, killSignal: "SIGKILL", maxBuffer: 30 * 1_048_576, encoding: "utf8", env: { PATH: process.env.PATH ?? "", LANG: "C.UTF-8", OMP_THREAD_LIMIT: "1", NODE_ENV: "production" } })).stdout;
export const MAKS_TEKS = 400_000;

const PEMISAH: [RegExp, string][] = [[/^(?:w:tab\b|\/w:tc$)/, "\t"], [/^(?:w:br\b|\/w:p$|\/w:tr$|\/si$)/, "\n"]];
const ENTITAS: Record<string, string> = { lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" };
/** Setiap tag dan kode karakter dibaca satu kali, sehingga hasilnya tidak pernah dibaca ulang sebagai tag baru. */
export const lepasXml = (s: string) => s.replace(/<([^>]*)>?|&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (asli, tag?: string, heks?: string, angka?: string, nama?: string) =>
  tag !== undefined ? (PEMISAH.find(([p]) => p.test(tag))?.[1] ?? "") : heks ? aman(parseInt(heks, 16)) : angka ? aman(Number(angka)) : (ENTITAS[nama!] ?? asli));
const aman = (n: number) => (n > 31 && n < 0x110000 && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : " ");

const MAKS_SEL = 200_000;
/** Isi lembar kerja baris demi baris, termasuk angkanya. Sel berformat persen ditulis sebagai persen, supaya kadar di tabel ikut terbaca. */
export function teksXlsx(isi: Buffer): string {
  const satu = (nama: string) => bukaZip(isi, nama)[0]?.toString("utf8") ?? "";
  const kata = satu("xl/sharedStrings.xml").split("</si>").slice(0, -1).map((x) => lepasXml(x.slice(x.lastIndexOf("<si"))).replace(/\s+/g, " ").trim());
  const gaya = satu("xl/styles.xml"), khusus = new Set([...gaya.matchAll(/<numFmt\b[^<>]*>/g)].filter((m) => /formatCode="[^"]*%/.test(m[0])).map((m) => /numFmtId="(\d+)"/.exec(m[0])?.[1]));
  const awal = gaya.indexOf("<cellXfs"), isiGaya = awal < 0 ? "" : gaya.slice(awal, gaya.indexOf("</cellXfs>", awal));
  const persen = [...isiGaya.matchAll(/<xf\b[^<>]*>/g)].map((m) => { const f = /numFmtId="(\d+)"/.exec(m[0])?.[1]; return f === "9" || f === "10" || khusus.has(f); });
  // Satu kata bisa dipakai ratusan ribu sel, jadi panjang hasilnya juga dibatasi.
  let sel = 0, panjang = 0;
  return bukaZip(isi, /^xl\/worksheets\/sheet\d+\.xml$/).map((lembar) => lembar.toString("utf8").split("</row>").map((baris) => baris.split("<c ").slice(1).flatMap((c): string | string[] => {
    if (++sel > MAKS_SEL || panjang > 2 * MAKS_TEKS) return [];
    const hasil = isiSel(c);
    panjang += hasil.length + 1;
    return hasil || [];
  }).join("\t")).filter((x) => x.trim()).join("\n")).join("\n");
  function isiSel(c: string): string {
    const kepala = c.slice(0, c.indexOf(">")), jenis = /\bt="(\w+)"/.exec(kepala)?.[1], v = /<v>([^<]*)<\/v>/.exec(c)?.[1];
    if (jenis === "s") return kata[Number(v)] ?? "";
    if (jenis === "inlineStr") return lepasXml(c.slice(c.indexOf(">") + 1)).trim();
    if (!v) return "";
    if (jenis === "str") return lepasXml(v);
    return persen[Number(/\bs="(\d+)"/.exec(kepala)?.[1])] && Number.isFinite(Number(v)) ? `${Math.round(Number(v) * 10_000) / 100}%` : v;
  }
}

/** Dipotong dulu, lalu spasi berderet diringkas dalam satu kali jalan. Tab dan jarak antarkolom tetap terlihat. */
export const rapi = (s: string) => s.slice(0, 4 * MAKS_TEKS).replaceAll("\0", "").replace(/[^\S\n]+/g, (x) => (x.includes("\t") ? "\t" : x.length > 2 ? "  " : " ")).replace(/[ \t]{1,2}\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAKS_TEKS);

const MAKS_TITIK = 80_000_000;
/** Gambar yang ukurannya jauh di luar hasil foto atau pindai biasa tidak dibuka, karena bisa menghabiskan memori server. */
export function titikGambar(b: Buffer): number {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return b.readUInt32BE(16) * b.readUInt32BE(20);
  for (let i = 2; i + 9 < b.length && b[i] === 0xff; i += 2 + b.readUInt16BE(i + 2)) {
    const t = b[i + 1]!;
    if (t >= 0xc0 && t <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(t)) return b.readUInt16BE(i + 5) * b.readUInt16BE(i + 7);
  }
  return 0;
}

/** Jumlah halaman yang dibaca bila hasil pindainya lebih panjang daripada batasnya. */
export type Terpotong = { dibaca: number; semua: number };
/** Teks untuk pencarian. Hasil pindai dibaca dengan Tesseract di server ini, tanpa layanan luar. */
export async function bacaTeks(isi: Buffer, tipe: string, maksHalaman: number): Promise<{ teks: string; ocr: boolean; terpotong?: Terpotong }> {
  if (tipe.includes("wordprocessingml")) {
    const bagian = bukaZip(isi, /^word\/(?:document|header\d*|footer\d*|footnotes|endnotes)\.xml$/);
    return { teks: rapi(bagian.map((b) => lepasXml(b.toString("utf8"))).join("\n")), ocr: false };
  }
  if (tipe.includes("spreadsheetml")) return { teks: rapi(teksXlsx(isi)), ocr: false };
  const folder = await mkdtemp(path.join(tmpdir(), "harmoni-baca-"));
  try {
    const asal = path.join(folder, "asal");
    await writeFile(asal, isi, { mode: 0o600 });
    if (tipe.startsWith("image/") && titikGambar(isi) > MAKS_TITIK) throw new Error("Gambar terlalu besar.");
    if (tipe.startsWith("image/")) return { teks: rapi(await alat("tesseract", [asal, "stdout", "-l", "ind+eng"], 120)), ocr: true };
    if (tipe !== "application/pdf") return { teks: "", ocr: false };
    const teks = await alat("pdftotext", ["-enc", "UTF-8", "-layout", asal, "-"]);
    const halaman = Math.max(1, teks.split("\f").length - 1);
    if (teks.replace(/\s/g, "").length > 40 * halaman) return { teks: rapi(teks.replaceAll("\f", "\n")), ocr: false };
    // Sisi terpanjang 2600 titik, setara 220 dpi untuk A4. Halaman raksasa ikut mengecil ke ukuran itu.
    await alat("pdftoppm", ["-scale-to", "2600", "-gray", "-png", "-l", String(maksHalaman), asal, path.join(folder, "hal")], 180);
    const hasil: string[] = [];
    for (const f of (await readdir(folder)).filter((x) => x.startsWith("hal")).sort()) hasil.push(await alat("tesseract", [path.join(folder, f), "stdout", "-l", "ind+eng"], 120));
    return { teks: rapi(hasil.join("\n")), ocr: true, ...(halaman > maksHalaman && { terpotong: { dibaca: maksHalaman, semua: halaman } }) };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
