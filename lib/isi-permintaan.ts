import { Galat } from "./galat";

/** Membaca isi permintaan sambil menghitung ukurannya, supaya kiriman raksasa berhenti sebelum memenuhi memori. */
async function baca(req: Request, maks: number, pesan: string): Promise<Uint8Array<ArrayBuffer>> {
  const terlalu = () => new Galat(pesan, 413);
  if (Number(req.headers.get("content-length") ?? 0) > maks) throw terlalu();
  const potongan: Uint8Array[] = [];
  let jumlah = 0;
  const pembaca = req.body?.getReader();
  while (pembaca) {
    const { done, value } = await pembaca.read();
    if (done) break;
    jumlah += value.byteLength;
    if (jumlah > maks) {
      void pembaca.cancel().catch(() => {});
      throw terlalu();
    }
    potongan.push(value);
  }
  const isi = new Uint8Array(jumlah);
  let letak = 0;
  for (const p of potongan) { isi.set(p, letak); letak += p.byteLength; }
  return isi;
}

export async function bacaJson(req: Request, maks = 262_144): Promise<unknown> {
  const isi = await baca(req, maks, "Isian terlalu panjang. Ringkas lalu simpan lagi.");
  try {
    return JSON.parse(new TextDecoder().decode(isi));
  } catch {
    return {};
  }
}

export async function bacaFormulir(req: Request, maks_mb: number): Promise<FormData> {
  const isi = await baca(req, maks_mb * 1_048_576 + 65_536, `Berkas lebih besar dari ${maks_mb} MB. Perkecil ukurannya lalu unggah lagi.`);
  try {
    return await new Response(isi, { headers: { "Content-Type": req.headers.get("content-type") ?? "" } }).formData();
  } catch {
    throw new Galat("Berkas tidak terbaca. Pilih berkasnya lagi lalu unggah ulang.", 400);
  }
}
