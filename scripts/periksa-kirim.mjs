// Penyaring sebelum mengunggah. Murni, ada uji unitnya. Repositori ini publik.
const TERLARANG = [
  [/^Acuan\//i, "berkas asli pengguna"],
  [/^(SPESIFIKASI-HARMONI|CLAUDE)\.md$|^\.claude\//i, "hanya untuk komputer ini"],
  [/(^|\/)\.env(?!\.example$)/, "berisi kunci"],
  [/\.(pem|p12|key|dump|sqlite|docx?|xlsx?|pdf)$/i, "dokumen, kunci, atau cadangan"],
  [/^(penyimpanan|\.uji|node_modules|\.next)\//, "hasil kerja aplikasi"],
];
export const masalahBerkas = (berkas) => berkas.flatMap((b) => TERLARANG.filter(([pola]) => pola.test(b)).map(([, sebab]) => `${b}: ${sebab}`));

// Angka contoh yang memang dipakai di uji. Yang lain dianggap nomor asli.
const FIKTIF = /^(0+|012345678901000)$/;
const POLA = [
  [/\b\d{2}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}\b|(?<![\w.])\d{15,16}(?![\w.])/g, "mirip NPWP atau NIK", (n) => !FIKTIF.test(n.replace(/\D/g, ""))],
  [/[\w.+-]+@(?:[\w-]+\.)*go\.id\b/gi, "alamat email dinas", (n) => !/@contoh\.go\.id$/i.test(n)],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----|\bgh[pousr]_\w{30,}|\bgithub_pat_\w{30,}|\bAKIA[0-9A-Z]{16}\b|\bsk-[\w-]{30,}|\b\d{8,10}:[\w-]{35}\b/g, "kunci rahasia", () => true],
];
/** Nilainya tidak ditampilkan, supaya tidak ikut tercatat di layar. */
export const masalahIsi = (baris) => [...new Set(baris.flatMap(({ berkas, teks }) => POLA.flatMap(([pola, sebab, asli]) => [...teks.matchAll(pola)].filter((m) => asli(m[0])).map(() => `${berkas}: ${sebab}`))))];

/** Bagian yang menjelaskan kegagalan, paling banyak 45 baris. */
export function ringkasGalat(isi, batas = 45) {
  const baris = isi.split("\n").filter((b) => b.trim() && !/^\s*(✓|ok )/.test(b));
  const mulai = baris.findIndex((b) => /^\s+1\) |error TS\d|\bFAIL\b|Failed to compile|##\[error\]|^Error:/.test(b));
  return (mulai < 0 ? baris.slice(-batas) : baris.slice(mulai, mulai + batas)).map((b) => b.slice(0, 240)).join("\n");
}
