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

/** Teks untuk pencarian. Hasil pindai dibaca dengan Tesseract di server ini, tanpa layanan luar. */
export async function bacaTeks(isi: Buffer, tipe: string, maksHalaman: number): Promise<{ teks: string; ocr: boolean }> {
  const rapi = (s: string) => s.replace(/\0/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAKS_TEKS);
  if (tipe.includes("wordprocessingml")) {
    const bagian = bukaZip(isi, /^word\/(?:document|header\d*|footer\d*|footnotes|endnotes)\.xml$/);
    return { teks: rapi(bagian.map((b) => lepasXml(b.toString("utf8"))).join("\n")), ocr: false };
  }
  if (tipe.includes("spreadsheetml")) return { teks: rapi(bukaZip(isi, "xl/sharedStrings.xml").map((b) => lepasXml(b.toString("utf8"))).join("\n")), ocr: false };
  const folder = await mkdtemp(path.join(tmpdir(), "harmoni-baca-"));
  try {
    const asal = path.join(folder, "asal");
    await writeFile(asal, isi, { mode: 0o600 });
    if (tipe.startsWith("image/")) return { teks: rapi(await alat("tesseract", [asal, "stdout", "-l", "ind+eng"], 120)), ocr: true };
    if (tipe !== "application/pdf") return { teks: "", ocr: false };
    const teks = await alat("pdftotext", ["-enc", "UTF-8", "-layout", asal, "-"]);
    const halaman = Math.max(1, teks.split("\f").length - 1);
    if (teks.replace(/\s/g, "").length > 40 * halaman) return { teks: rapi(teks.replaceAll("\f", "\n")), ocr: false };
    await alat("pdftoppm", ["-r", "200", "-gray", "-png", "-l", String(maksHalaman), asal, path.join(folder, "hal")], 180);
    const hasil: string[] = [];
    for (const f of (await readdir(folder)).filter((x) => x.startsWith("hal")).sort()) hasil.push(await alat("tesseract", [path.join(folder, f), "stdout", "-l", "ind+eng"], 120));
    return { teks: rapi(hasil.join("\n")), ocr: true };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
