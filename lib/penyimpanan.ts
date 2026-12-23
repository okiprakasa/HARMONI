import { createReadStream } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

/** Satu pintu untuk berkas. Tulis adaptor lain (misalnya S3) dengan bentuk yang sama bila diperlukan. */
export interface Penyimpanan {
  simpan(kunci: string, isi: Buffer): Promise<void>;
  baca(kunci: string): Promise<Buffer>;
  alir(kunci: string): ReadableStream;
}

const akar = () => path.resolve(/* turbopackIgnore: true */ process.env.FOLDER_BERKAS ?? "./penyimpanan");
function jalur(kunci: string) {
  if (!/^[a-z0-9-]+$/.test(kunci)) throw new Error("Kunci berkas tidak sah.");
  return path.join(akar(), kunci.slice(-2), kunci);
}

export const penyimpanan: Penyimpanan = {
  async simpan(kunci, isi) {
    await mkdir(path.dirname(jalur(kunci)), { recursive: true });
    await writeFile(jalur(kunci), isi, { mode: 0o600, flag: "wx" });
  },
  baca: (kunci) => readFile(jalur(kunci)),
  alir: (kunci) => Readable.toWeb(createReadStream(jalur(kunci))) as ReadableStream,
};
