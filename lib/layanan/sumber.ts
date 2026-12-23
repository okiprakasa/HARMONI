import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import type { Koneksi } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { ratakan } from "@/lib/pustaka/aturan";
import type { PenggunaSesi } from "@/lib/sesi";
import { digitPos } from "@/lib/status";
import { hariIni, isiAtauNull, keDate } from "@/lib/waktu";
import { hitungUlang } from "./ciri";
import { kunciKajian, uuidSah } from "./kajian";
import { opsional, tanggalOpsional, wajib } from "./skema";

export const JENIS_RUJUKAN = {
  ruling: "Ruling negara lain", hsc: "Keputusan atau opini HSC", asean: "Ruling ASEAN", jurnal: "Jurnal", buku: "Buku", standar: "Standar", web: "Situs web", lain: "Lainnya",
} as const;
export type JenisRujukan = keyof typeof JENIS_RUJUKAN;
const posOpsional = z.string().nullish().transform((s) => digitPos(s ?? "") || null).refine((s) => !s || [4, 6, 8].includes(s.length), "Pos harus 4, 6, atau 8 digit.");

export const skemaRujukan = z.object({
  jenis: z.enum(Object.keys(JENIS_RUJUKAN) as [JenisRujukan, ...JenisRujukan[]]), judul: wajib("Judul", 500), penulis: wajib("Penulis atau lembaga", 300),
  tahun: z.union([z.literal("").transform(() => null), z.null(), z.coerce.number().int("Tahun harus angka.").min(1800, "Tahun tidak dikenali.").max(2200, "Tahun tidak dikenali.")]).optional().transform((x) => x ?? null),
  nomor: opsional(200), tautan: z.string().trim().max(1000).nullish().transform((s) => s || null).refine((s) => !s || (URL.canParse(s) && /^https?:$/.test(new URL(s).protocol)), "Tautan harus diawali http:// atau https://."),
  diakses: tanggalOpsional("Tanggal diakses"), pos: posOpsional,
  ringkasan: wajib("Ringkasan dengan kata sendiri", 5000), kajian_id: z.uuid().nullish(),
}).superRefine((d, c) => {
  if (d.tautan && !d.diakses) c.addIssue({ code: "custom", path: ["diakses"], message: "Isi tanggal diakses, karena isi tautan bisa berubah." });
  if (d.diakses && d.diakses > hariIni()) c.addIssue({ code: "custom", path: ["diakses"], message: "Tanggal diakses tidak boleh setelah hari ini." });
});
export async function simpanRujukan(k: Koneksi, id: string | null, d: z.output<typeof skemaRujukan>, p: PenggunaSesi) {
  const { kajian_id, diakses, ...isi } = d, data = { ...isi, diakses: diakses ? keDate(diakses) : null };
  const lama = id && uuidSah(id) ? await k.rujukan.findFirst({ where: { id, dibatalkan_pada: null } }) : null;
  if (id && !lama) throw new Galat("Rujukan tidak ditemukan.", 404);
  if (kajian_id) await kunciKajian(k, kajian_id);
  const r = lama ? await k.rujukan.update({ where: { id: lama.id }, data }) : await k.rujukan.create({ data: { ...data, dibuat_oleh: p.id, ...(kajian_id && { kajian: { connect: { id: kajian_id } } }) } });
  await catatAudit(k, p, lama ? "Mengubah rujukan" : "Menambah rujukan", "rujukan", r.id, lama && { judul: lama.judul, ringkasan: lama.ringkasan, tautan: lama.tautan, diakses: isiAtauNull(lama.diakses) }, d);
}
export async function pasangRujukan(k: Koneksi, kajian_id: string, d: { rujukan_id: string; pasang: boolean }, p: PenggunaSesi) {
  await kunciKajian(k, kajian_id);
  if (!(await k.rujukan.count({ where: { id: d.rujukan_id, dibatalkan_pada: null } }))) throw new Galat("Rujukan tidak ditemukan.", 404);
  await k.kajian.update({ where: { id: kajian_id }, data: { rujukan: { [d.pasang ? "connect" : "disconnect"]: { id: d.rujukan_id } } } });
  await catatAudit(k, p, d.pasang ? "Memasang rujukan" : "Melepas rujukan", "kajian", kajian_id, null, { rujukan_id: d.rujukan_id });
}

export const skemaCatatan = z.object({ judul: wajib("Judul", 300), isi: wajib("Isi catatan", 10_000), pos: posOpsional, kajian_id: z.uuid().nullish() });
export async function simpanCatatan(k: Koneksi, id: string | null, d: z.output<typeof skemaCatatan>, p: PenggunaSesi) {
  const lama = id && uuidSah(id) ? await k.catatan_belajar.findFirst({ where: { id, dibatalkan_pada: null } }) : null;
  if (id && !lama) throw new Galat("Catatan tidak ditemukan.", 404);
  if (lama && lama.penulis_id !== p.id) throw new Galat("Hanya penulisnya yang bisa mengubah catatan ini.", 403);
  if (!lama && d.kajian_id) await kunciKajian(k, d.kajian_id);
  const isi = { judul: d.judul, isi: d.isi, pos: d.pos };
  const c = lama ? await k.catatan_belajar.update({ where: { id: lama.id }, data: isi }) : await k.catatan_belajar.create({ data: { ...isi, kajian_id: d.kajian_id ?? null, penulis_id: p.id } });
  if (c.kajian_id) await hitungUlang(k, c.kajian_id);
  await catatAudit(k, p, lama ? "Mengubah catatan pembelajaran" : "Menulis catatan pembelajaran", "catatan_belajar", c.id, lama && { judul: lama.judul, isi: lama.isi }, isi);
}

export async function tarikSumber(k: Koneksi, jenis: "rujukan" | "catatan", id: string, p: PenggunaSesi) {
  const milik = p.peran === "kasi" ? {} : jenis === "rujukan" ? { dibuat_oleh: p.id } : { penulis_id: p.id };
  const data = { dibatalkan_pada: new Date() }, where = { id, dibatalkan_pada: null, ...milik };
  const { count } = !uuidSah(id) ? { count: 0 } : jenis === "rujukan" ? await k.rujukan.updateMany({ where, data }) : await k.catatan_belajar.updateMany({ where, data });
  if (!count) throw new Galat("Hanya penulisnya atau Kasi yang bisa menarik catatan ini.", 403);
  if (jenis === "catatan") {
    const c = await k.catatan_belajar.findUniqueOrThrow({ where: { id } });
    if (c.kajian_id) await hitungUlang(k, c.kajian_id);
  }
  await catatAudit(k, p, jenis === "rujukan" ? "Menarik rujukan" : "Menarik catatan pembelajaran", jenis === "rujukan" ? "rujukan" : "catatan_belajar", id);
}

export const skemaPadanan = z.object({
  jenis: z.enum(["komposisi", "fungsi", "bentuk", "umum"]), istilah: wajib("Istilah baku", 100),
  padanan: z.string({ error: "Padanan belum diisi." }).transform((s) => [...new Set(s.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean))]).refine((d) => d.length > 0, "Isi paling sedikit satu padanan.").refine((d) => d.length <= 40 && d.every((x) => x.length <= 100), "Padanan terlalu banyak atau terlalu panjang."),
});
/** Satu kata hanya boleh menunjuk ke satu istilah baku. Kalau tidak, dua bahan berbeda akan dianggap sama. */
export async function simpanPadanan(k: Koneksi, id: string | null, d: z.output<typeof skemaPadanan>, p: PenggunaSesi) {
  const lama = id && uuidSah(id) ? await k.padanan_istilah.findUnique({ where: { id } }) : null;
  if (id && !lama) throw new Galat("Padanan tidak ditemukan.", 404);
  const kata = [d.istilah, ...d.padanan].map(ratakan);
  if (kata.some((x) => !x.trim())) throw new Galat("Istilah harus memuat huruf atau angka.", 422, "istilah");
  const bentrok = (await k.padanan_istilah.findMany({ where: id ? { NOT: { id } } : {} })).find((x) => [x.istilah, ...x.padanan].some((y) => kata.includes(ratakan(y))));
  if (bentrok) throw new Galat(`Salah satu kata sudah dipakai pada istilah "${bentrok.istilah}".`, 409, "padanan");
  const data = { ...d, padanan: d.padanan.filter((x) => ratakan(x) !== ratakan(d.istilah)) };
  const r = lama ? await k.padanan_istilah.update({ where: { id: lama.id }, data }) : await k.padanan_istilah.create({ data });
  await catatAudit(k, p, lama ? "Mengubah padanan istilah" : "Menambah padanan istilah", "padanan_istilah", r.id, lama && { istilah: lama.istilah, padanan: lama.padanan }, data);
}
export async function hapusPadanan(k: Koneksi, id: string, p: PenggunaSesi) {
  const lama = uuidSah(id) ? await k.padanan_istilah.findUnique({ where: { id } }) : null;
  if (!lama) throw new Galat("Padanan tidak ditemukan.", 404);
  await k.padanan_istilah.delete({ where: { id } });
  await catatAudit(k, p, "Menghapus padanan istilah", "padanan_istilah", id, { jenis: lama.jenis, istilah: lama.istilah, padanan: lama.padanan });
}
