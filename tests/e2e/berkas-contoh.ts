import { deflateRawSync } from "node:zlib";
// Pembuat berkas uji. Semua isinya fiktif.
export const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const aman = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function zip(berkas: [string, string][]): Buffer {
  const lokal: Buffer[] = [], pusat: Buffer[] = [];
  let letak = 0;
  for (const [nama, teks] of berkas) {
    const n = Buffer.from(nama), isi = Buffer.from(teks), m = deflateRawSync(isi), a = Buffer.alloc(30), c = Buffer.alloc(46);
    a.writeUInt32LE(0x04034b50, 0); a.writeUInt16LE(8, 8); a.writeUInt32LE(m.length, 18); a.writeUInt32LE(isi.length, 22); a.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(m.length, 20); c.writeUInt32LE(isi.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(letak, 42);
    lokal.push(a, n, m); pusat.push(c, n);
    letak += 30 + n.length + m.length;
  }
  const daftar = Buffer.concat(pusat), akhir = Buffer.alloc(22);
  akhir.writeUInt32LE(0x06054b50, 0); akhir.writeUInt16LE(berkas.length, 8); akhir.writeUInt16LE(berkas.length, 10); akhir.writeUInt32LE(daftar.length, 12); akhir.writeUInt32LE(letak, 16);
  return Buffer.concat([...lokal, daftar, akhir]);
}
export const docx = (baris: string[]) => zip([["word/document.xml", `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${baris.map((b) => `<w:p><w:r><w:t>${aman(b)}</w:t></w:r></w:p>`).join("")}</w:body></w:document>`]]);

/** PDF tanpa teks, seperti hasil pindai yang kosong. */
export function pdfPindai(halaman: number): Buffer {
  const anak = Array.from({ length: halaman }, (_, i) => `${i + 3} 0 R`).join(" ");
  const objek = ["<</Type/Catalog/Pages 2 0 R>>", `<</Type/Pages/Kids[${anak}]/Count ${halaman}>>`, ...Array.from({ length: halaman }, () => "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>")];
  return susunPdf(objek);
}
/** PDF satu halaman dengan teks yang bisa dipilih. */
export function pdf(baris: string[]): Buffer {
  const alir = `BT /F1 11 Tf 50 780 Td 16 TL ${baris.map((b) => `(${b.replace(/[()\\]/g, "\\$&")}) Tj T*`).join(" ")} ET`;
  const objek = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>", "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>", `<</Length ${alir.length}>>stream\n${alir}\nendstream`, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"];
  return susunPdf(objek);
}
function susunPdf(objek: string[]): Buffer {
  let isi = "%PDF-1.4\n";
  const letak = objek.map((o, i) => { const l = isi.length; isi += `${i + 1} 0 obj${o}endobj\n`; return l; });
  const x = isi.length;
  isi += `xref\n0 ${objek.length + 1}\n0000000000 65535 f \n${letak.map((l) => `${String(l).padStart(10, "0")} 00000 n \n`).join("")}trailer<</Size ${objek.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(isi, "latin1");
}
