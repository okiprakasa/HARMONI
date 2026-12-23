import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db, type Koneksi, type Prisma } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { ambilPengaturan } from "@/lib/pengaturan";
import { berlakuSampai, ciriDari, keadaanKajian, kemiripan, rapiPos, ratakan, type Ciri, type Keadaan } from "@/lib/pustaka/aturan";
import type { PenggunaSesi } from "@/lib/sesi";
import type { Peran } from "@/lib/generated/prisma/enums";
import { digitPos, KLASBAR } from "@/lib/status";
import { hariIni, isiAtauNull, keDate } from "@/lib/waktu";
import { ambilPadanan, dokumenKajian, hitungUlang, JENIS_DIBACA } from "./ciri";
import { nomorPksiOpsional, opsional, tanggalOpsional, wajib } from "./skema";

/** Semua pegawai Klasbar membaca pustaka. Yang menulis hanya analis dan Kasi. */
export const PEMBACA = KLASBAR;
export const PENULIS: Peran[] = ["pelaksana", "kasi"];
export const bolehMenulis = (p: { peran: Peran }) => PENULIS.includes(p.peran);
export const uuidSah = (s: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s);

const posBebas = (nama: string) => z.string({ error: `${nama} belum diisi.` }).transform(digitPos).refine((s) => [4, 6, 8].includes(s.length), `${nama} harus 4, 6, atau 8 digit.`);
const posOpsional = z.string().nullish().transform((s) => digitPos(s ?? "") || null);
export const skemaKajian = z.object({
  nama_barang: wajib("Nama barang", 500), bentuk: opsional(500), komposisi: opsional(5000), fungsi: opsional(2000), proses: opsional(5000), kemasan: opsional(500),
  nomor_pksi: nomorPksiOpsional, tanggal_pksi: tanggalOpsional("Tanggal PKSI"), pos_tarif: posOpsional.refine((s) => !s || s.length === 8, "Pos tarif harus 8 digit."),
  kumhs: opsional(500), catatan_pos: opsional(5000), nomor_shpib: opsional(200), data_teknis: opsional(10_000), titik_kritis: opsional(5000), mudah_keliru: opsional(5000),
  pos: z.array(z.object({ pos: posBebas("Pos yang dipertimbangkan"), uraian: opsional(1000), dipilih: z.boolean(), alasan: wajib("Alasan", 5000) })).max(20, "Paling banyak 20 pos.").default([]),
  diperiksa: z.boolean().default(false), versi: z.string().max(40).nullish(),
}).superRefine((d, c) => {
  if (d.pos.filter((x) => x.dipilih).length > 1) c.addIssue({ code: "custom", path: ["pos"], message: "Hanya satu pos yang bisa dipilih." });
  if (new Set(d.pos.map((x) => x.pos)).size !== d.pos.length) c.addIssue({ code: "custom", path: ["pos"], message: "Ada pos yang ditulis dua kali." });
  if (d.tanggal_pksi && d.tanggal_pksi > hariIni()) c.addIssue({ code: "custom", path: ["tanggal_pksi"], message: "Tanggal PKSI tidak boleh setelah hari ini." });
});
export type IsianKajian = z.output<typeof skemaKajian>;

export const SERTA_KAJIAN = {
  permohonan: {
    select: {
      id: true, id_nadine: true, nomor_pksi: true, tanggal_pksi: true, pos_tetap: true, status: true, merek: true, seksi: true, dibatalkan_pada: true, importir: { select: { nama: true } },
      uji_lab: { where: { dibatalkan_pada: null }, select: { nomor_shpib: true } },
      peninjauan: { where: { dibatalkan_pada: null, status: "terbit" }, select: { id: true, id_nadine: true, nomor_pksi: true } },
    },
  },
  pengganti: { select: { id: true, id_nadine: true, nomor_pksi: true } },
} satisfies Prisma.kajianInclude;
export type KajianSerta = Prisma.kajianGetPayload<{ include: typeof SERTA_KAJIAN; omit: { teks_cari: true } }>;

/** Nomor, tanggal, pos, dan keadaan. Bila tertaut, permohonannya yang menentukan. */
export function pokokKajian(d: KajianSerta, tahun: number, kini = hariIni()) {
  // Permohonan yang dibatalkan tidak lagi menentukan apa pun.
  const b = d.permohonan?.dibatalkan_pada ? null : d.permohonan, tanggal = isiAtauNull(b?.tanggal_pksi ?? d.tanggal_pksi), ganti = b?.peninjauan[0] ?? d.pengganti;
  const shpib = [...new Set([...(b?.uji_lab.map((x) => x.nomor_shpib) ?? []), d.nomor_shpib].filter((x): x is string => Boolean(x)))];
  const pos = b?.pos_tetap ?? d.pos_tarif, nomor = b?.nomor_pksi ?? d.nomor_pksi;
  return {
    nomor, tanggal, pos: pos && rapiPos(pos), shpib, sampai: tanggal && berlakuSampai(tanggal, tahun), ganti,
    keadaan: keadaanKajian({ nomor, tanggal, diganti: Boolean(d.diganti_pada || ganti), tinjau: Boolean(d.tinjau_pada) }, tahun, kini),
  };
}
export const masaBerlaku = async (k: Koneksi = db) => (await ambilPengaturan("pustaka", k)).masa_berlaku_tahun;

export async function kunciKajian(k: Koneksi, id: string) {
  if (uuidSah(id)) await k.$queryRaw`SELECT id FROM kajian WHERE id = ${id}::uuid FOR UPDATE`;
  const d = uuidSah(id) ? await k.kajian.findFirst({ where: { id, dibatalkan_pada: null }, omit: { teks_cari: true }, include: SERTA_KAJIAN }) : null;
  if (!d) throw new Galat("Lembar kajian tidak ditemukan atau sudah ditarik.", 404);
  return d;
}

/** Nomor PKSI hanya boleh ada di satu lembar, termasuk yang nomornya dibaca dari permohonan. */
export async function pastikanNomor(k: Koneksi, nomor: string, kecuali?: string) {
  const ada = await k.kajian.findFirst({ where: { dibatalkan_pada: null, NOT: kecuali ? { id: kecuali } : undefined, OR: [{ nomor_pksi: nomor }, { permohonan: { nomor_pksi: nomor, dibatalkan_pada: null } }] }, select: { nama_barang: true } });
  if (ada) throw new Galat(`Nomor PKSI ini sudah ada pada lembar "${ada.nama_barang}". Gabungkan berkasnya ke lembar itu.`, 409, "nomor_pksi");
}

export async function simpanKajian(k: Koneksi, id: string | null, d: IsianKajian, p: PenggunaSesi) {
  const lama = id ? await kunciKajian(k, id) : null;
  if (lama && d.versi && d.versi !== lama.diubah_pada.toISOString()) throw new Galat("Lembar ini baru saja diubah orang lain. Muat ulang halaman, lalu isi kembali perubahan Anda.", 409);
  const { pos, diperiksa, versi: _versi, tanggal_pksi, ...isi } = d;
  // Yang tertaut membaca nomor, tanggal, dan pos dari permohonannya, supaya tidak pernah ada dua versi.
  const penetapan = lama?.permohonan ? { nomor_pksi: null, tanggal_pksi: null, pos_tarif: null } : { nomor_pksi: d.nomor_pksi, tanggal_pksi: tanggal_pksi ? keDate(tanggal_pksi) : null, pos_tarif: d.pos_tarif };
  if (penetapan.nomor_pksi) await pastikanNomor(k, penetapan.nomor_pksi, id ?? undefined);
  const periksa = diperiksa ? { diperiksa_pada: lama?.diperiksa_pada ?? new Date(), diperiksa_oleh: lama?.diperiksa_oleh ?? p.id } : { diperiksa_pada: null, diperiksa_oleh: null };
  const data = { ...isi, ...penetapan, ...periksa };
  const { id: kajian_id } = lama ? await k.kajian.update({ where: { id: lama.id }, data }) : await k.kajian.create({ data: { ...data, dibuat_oleh: p.id } });
  const posLama = lama && (await k.pos_dipertimbangkan.findMany({ where: { kajian_id }, orderBy: { urutan: "asc" }, select: { pos: true, uraian: true, dipilih: true, alasan: true } }));
  await k.pos_dipertimbangkan.deleteMany({ where: { kajian_id } });
  await k.pos_dipertimbangkan.createMany({ data: pos.map((x, urutan) => ({ ...x, kajian_id, urutan })) });
  await hitungUlang(k, kajian_id);
  const jejak = (x: Record<string, unknown>) => Object.fromEntries(Object.keys(isi).map((n) => [n, x[n] ?? null]));
  await catatAudit(k, p, lama ? "Mengubah lembar kajian" : "Membuat lembar kajian", "kajian", kajian_id, lama && { ...jejak(lama), pos: posLama }, { ...jejak(isi), pos });
  return { id: kajian_id };
}

/** Lembar dari permohonan. Berkas kajian, SHPIB, dan PKSI yang sudah diunggah langsung ikut dibaca. */
export async function kajianDariPermohonan(k: Koneksi, permohonan_id: string, p: PenggunaSesi) {
  if (uuidSah(permohonan_id)) await k.$queryRaw`SELECT id FROM permohonan WHERE id = ${permohonan_id}::uuid FOR UPDATE`;
  const b = uuidSah(permohonan_id) ? await k.permohonan.findFirst({ where: { id: permohonan_id, dibatalkan_pada: null }, include: { kajian: { select: { id: true } } } }) : null;
  if (!b) throw new Galat("Permohonan tidak ditemukan atau sudah dibatalkan.", 404);
  if (b.kajian) return { id: b.kajian.id };
  const d = await k.kajian.create({ data: { permohonan_id, nama_barang: b.nama_barang, data_teknis: b.uraian, dibuat_oleh: p.id } });
  await k.dokumen.updateMany({ where: { permohonan_id, jenis: { in: JENIS_DIBACA }, dibatalkan_pada: null, status_baca: "tidak_perlu" }, data: { status_baca: "menunggu" } });
  await hitungUlang(k, d.id);
  await catatAudit(k, p, "Membuat lembar kajian", "kajian", d.id, null, { permohonan_id });
  return { id: d.id };
}

// ---------- Keadaan ----------

export const skemaKeadaan = z.discriminatedUnion("tindakan", [
  z.object({ tindakan: z.literal("ganti"), tanggal: tanggalOpsional("Tanggal").refine((s) => s !== null, "Tanggal belum diisi."), alasan: wajib("Alasan", 1000) }),
  z.object({ tindakan: z.literal("tinjau"), alasan: wajib("Alasan", 1000) }),
  z.object({ tindakan: z.literal("batal_ganti") }),
  z.object({ tindakan: z.literal("selesai_tinjau"), alasan: wajib("Hasil peninjauan", 1000) }),
]);
export async function ubahKeadaan(k: Koneksi, id: string, d: z.output<typeof skemaKeadaan>, p: PenggunaSesi) {
  const lama = await kunciKajian(k, id);
  if (d.tindakan === "ganti" && d.tanggal! > hariIni()) throw new Galat("Tanggal tidak boleh setelah hari ini.", 422, "tanggal");
  const data = {
    ganti: () => ({ diganti_pada: keDate((d as { tanggal: string }).tanggal), diganti_alasan: (d as { alasan: string }).alasan }),
    batal_ganti: () => ({ diganti_pada: null, diganti_alasan: null }),
    tinjau: () => ({ tinjau_pada: keDate(hariIni()), tinjau_alasan: (d as { alasan: string }).alasan }),
    selesai_tinjau: () => ({ tinjau_pada: null, tinjau_alasan: null }),
  }[d.tindakan]();
  await k.kajian.update({ where: { id }, data });
  const nama = { ganti: "Menandai kajian diganti", batal_ganti: "Mencabut tanda diganti", tinjau: "Menandai kajian perlu ditinjau", selesai_tinjau: "Menyelesaikan peninjauan kajian" }[d.tindakan];
  await catatAudit(k, p, nama, "kajian", id, { diganti_pada: isiAtauNull(lama.diganti_pada), diganti_alasan: lama.diganti_alasan, tinjau_pada: isiAtauNull(lama.tinjau_pada), tinjau_alasan: lama.tinjau_alasan }, d);
}

export const skemaTinjau = z.object({
  pos: z.string({ error: "Pos belum diisi." }).transform((s) => [...new Set(s.split(/[\s,;]+/).map(digitPos).filter(Boolean))]).refine((d) => d.length > 0, "Pos belum diisi.")
    .refine((d) => d.every((x) => [2, 4, 6, 8].includes(x.length)), "Tulis bab 2 digit, atau pos 4, 6, atau 8 digit.").refine((d) => d.length <= 200, "Paling banyak 200 pos sekaligus."),
  alasan: wajib("Alasan", 1000), terapkan: z.boolean().default(false), sidik: z.number().int().nullish(),
});
/** Menandai banyak kajian sekaligus, misalnya saat BTKI diperbarui. Daftarnya ditampilkan dulu sebelum diterapkan. */
export async function tandaiTinjau(k: Koneksi, d: z.output<typeof skemaTinjau>, p: PenggunaSesi) {
  const semua = await k.kajian.findMany({ where: { dibatalkan_pada: null, tinjau_pada: null }, omit: { teks_cari: true }, include: { ...SERTA_KAJIAN, pos: { where: { dipilih: true }, select: { pos: true } } }, orderBy: { nama_barang: "asc" } });
  const tahun = await masaBerlaku(k);
  let tanpaPos = 0;
  // Pos kajian yang hanya tercatat 4 digit bisa saja termasuk pos 8 digit yang berubah, jadi ikut ditampilkan dengan tanda.
  const kena = semua.flatMap((x) => {
    const i = pokokKajian(x, tahun), pos = digitPos(i.pos ?? x.pos[0]?.pos ?? (x.ciri as Partial<Ciri>).pos ?? "");
    if (i.keadaan === "diganti") return [];
    if (!pos) return tanpaPos++, [];
    const pasti = d.pos.some((a) => pos.startsWith(a));
    return pasti || d.pos.some((a) => a.startsWith(pos)) ? [{ x, i, pos, pasti }] : [];
  });
  if (d.terapkan) {
    if (kena.length !== d.sidik) throw new Galat("Daftarnya baru saja berubah. Lihat lagi daftarnya sebelum menandai.", 409);
    await k.kajian.updateMany({ where: { id: { in: kena.map(({ x }) => x.id) } }, data: { tinjau_pada: keDate(hariIni()), tinjau_alasan: d.alasan } });
    await catatAudit(k, p, "Menandai kajian perlu ditinjau", "kajian", null, null, { pos: d.pos, alasan: d.alasan, jumlah: kena.length, kajian: kena.map(({ x }) => x.id) });
  }
  return { diterapkan: d.terapkan, tanpaPos, kajian: kena.map(({ x, i, pos, pasti }) => ({ id: x.id, nama: x.nama_barang, pos: rapiPos(pos), nomor: i.nomor, pasti })) };
}

// ---------- Pencarian dan kemiripan ----------

export type HasilKajian = { id: string; nama: string; nomor: string | null; pos: string | null; tanggal: string | null; keadaan: Keadaan; alasan: string[]; perusahaan: string | null; diperiksa: boolean };
const keHasil = (d: KajianSerta, tahun: number, alasan: string[] = []): HasilKajian => {
  const i = pokokKajian(d, tahun);
  return { id: d.id, nama: d.nama_barang, nomor: i.nomor, pos: i.pos, tanggal: i.tanggal, keadaan: i.keadaan, alasan, perusahaan: d.permohonan?.importir.nama ?? null, diperiksa: Boolean(d.diperiksa_pada || (d.permohonan && !d.permohonan.dibatalkan_pada)) };
};

type Calon = { id: string; ciri: Ciri; mirip: number; cocok: boolean };
const lolosPola = (s: string) => `%${s.replace(/[\\%_]/g, "\\$&")}%`;
/** Huruf dan angka saja, sehingga aman menjadi bagian tsquery. */
const kataKueri = (s: string) => ratakan(s).trim().split(" ").filter((x) => x.length > 1);

const AMBANG = 20;
export async function serupa(asal: { ciri: Ciri; nama: string }, kecuali: string | null, maks = 5): Promise<HasilKajian[]> {
  const kata = [...asal.ciri.komposisi, ...asal.ciri.fungsi, ...asal.ciri.kata.slice(0, 15)].flatMap(kataKueri);
  const kueri = [...new Set(kata)].join(" | "), pos4 = asal.ciri.pos.slice(0, 4);
  const calon = await db.$queryRaw<Calon[]>`
    SELECT id, ciri, similarity(nama_barang, ${asal.nama})::float8 AS mirip, true AS cocok FROM kajian
    WHERE dibatalkan_pada IS NULL AND id IS DISTINCT FROM ${kecuali}::uuid
      AND ((${pos4} <> '' AND left(ciri->>'pos', 4) = ${pos4}) OR nama_barang % ${asal.nama} OR (${kueri} <> '' AND teks_vektor @@ to_tsquery('indonesian', ${kueri || "x"})))
    ORDER BY COALESCE(left(ciri->>'pos', 4) = ${pos4}, false) DESC, mirip DESC, dibuat_pada DESC LIMIT 500`;
  const nilai = calon.map((c) => ({ c, h: nilaiCalon(asal.ciri, c) })).filter(({ h }) => h.nilai >= AMBANG && h.alasan.length).sort((a, b) => b.h.nilai - a.h.nilai).slice(0, maks);
  return muat(nilai.map(({ c, h }) => [c.id, h.alasan]));
}
function nilaiCalon(asal: Ciri, c: Calon) {
  const h = kemiripan(asal, { ...KOSONG, ...c.ciri });
  return c.mirip >= 0.35 ? { nilai: h.nilai + Math.round(20 * c.mirip), alasan: [...h.alasan, "nama barang mirip"] } : h;
}
const KOSONG: Ciri = { pos: "", komposisi: [], fungsi: [], bentuk: [], kata: [] };
async function muat(daftar: [string, string[]][]): Promise<HasilKajian[]> {
  const [isi, tahun] = await Promise.all([db.kajian.findMany({ where: { id: { in: daftar.map(([id]) => id) } }, omit: { teks_cari: true }, include: SERTA_KAJIAN }), masaBerlaku()]);
  const peta = new Map(isi.map((x) => [x.id, x]));
  return daftar.flatMap(([id, alasan]) => (peta.has(id) ? [keHasil(peta.get(id)!, tahun, alasan)] : []));
}

export async function serupaPermohonan(b: { nama_barang: string; uraian: string | null; merek: string | null; pos_tetap: string | null; pos_pendapat: string | null; kajian: { id: string } | null }) {
  const ciri = ciriDari({ nama: b.nama_barang, pos: b.pos_tetap ?? b.pos_pendapat, lain: [b.uraian] }, await ambilPadanan(db));
  return serupa({ ciri, nama: b.nama_barang }, b.kajian?.id ?? null, 3);
}

export type HasilPustaka = {
  kajian: HasilKajian[];
  rujukan: { id: string; jenis: string; judul: string; penulis: string; tahun: number | null }[];
  catatan: { id: string; judul: string; isi: string; pos: string | null; penulis: string; kajian_id: string | null }[];
};
export async function cariPustaka(q: string, maks = 30): Promise<HasilPustaka> {
  if (!q) {
    const baru = await db.kajian.findMany({ where: { dibatalkan_pada: null }, orderBy: { dibuat_pada: "desc" }, take: 15, select: { id: true } });
    return { kajian: await muat(baru.map((x) => [x.id, []])), rujukan: [], catatan: [] };
  }
  // 19.01 dan 1901.90 dicari sebagai angka utuh.
  const rapi = q.replace(/(?<![\w./-])\d{2}\.\d{2}(?![\w./-])|(?<![\w./-])\d{4}\.\d{2}(?:\.\d{2})?(?![\w./-])/g, digitPos);
  const kata = kataKueri(rapi), semua = kata.map((x) => `${x}:*`).join(" & ") || "x", salahSatu = kata.join(" | ") || "x", pola = lolosPola(q);
  // Nomor yang kosong menghasilkan NULL, dan NULL terurut paling atas. COALESCE menjaga yang benar-benar cocok tetap lebih dulu.
  const calon = await db.$queryRaw<Calon[]>`
    SELECT k.id, k.ciri, word_similarity(${q}, k.nama_barang)::float8 AS mirip,
      COALESCE(k.teks_vektor @@ to_tsquery('indonesian', ${semua}) OR k.nama_barang ILIKE ${pola} OR k.nomor_pksi ILIKE ${pola} OR k.nomor_shpib ILIKE ${pola} OR b.nomor_pksi ILIKE ${pola} OR b.id_nadine ILIKE ${pola}, false) AS cocok
    FROM kajian k LEFT JOIN permohonan b ON b.id = k.permohonan_id AND b.dibatalkan_pada IS NULL
    WHERE k.dibatalkan_pada IS NULL AND (k.teks_vektor @@ to_tsquery('indonesian', ${semua}) OR k.teks_vektor @@ to_tsquery('indonesian', ${salahSatu})
      OR k.nama_barang ILIKE ${pola} OR k.nomor_pksi ILIKE ${pola} OR k.nomor_shpib ILIKE ${pola} OR b.nomor_pksi ILIKE ${pola} OR b.id_nadine ILIKE ${pola} OR ${q} <% k.nama_barang)
    ORDER BY cocok DESC, mirip DESC, k.dibuat_pada DESC LIMIT 300`;
  const pos = kata.find((x) => /^\d{4,8}$/.test(x)) ?? null;
  const asal = ciriDari({ nama: q, pos, lain: [] }, await ambilPadanan(db));
  const urut = calon.map((c) => ({ c, h: nilaiCalon(asal, c) })).filter(({ c, h }) => c.cocok || (h.nilai >= AMBANG && h.alasan.length))
    .sort((a, b) => Number(b.c.cocok) - Number(a.c.cocok) || b.h.nilai - a.h.nilai || b.c.mirip - a.c.mirip).slice(0, maks);
  const tiap = q.split(/\s+/).filter(Boolean).slice(0, 8), memuat = (x: string) => ({ contains: x.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const });
  const posCari = (x: string) => ({ startsWith: digitPos(x) || "-" });
  const [kajian, rujukan, catatan] = await Promise.all([
    muat(urut.map(({ c, h }) => [c.id, h.alasan])),
    db.rujukan.findMany({ where: { dibatalkan_pada: null, AND: tiap.map((x) => ({ OR: [{ judul: memuat(x) }, { penulis: memuat(x) }, { nomor: memuat(x) }, { ringkasan: memuat(x) }, { pos: posCari(x) }] })) }, orderBy: { dibuat_pada: "desc" }, take: 10, select: { id: true, jenis: true, judul: true, penulis: true, tahun: true } }),
    db.catatan_belajar.findMany({ where: { dibatalkan_pada: null, AND: tiap.map((x) => ({ OR: [{ judul: memuat(x) }, { isi: memuat(x) }, { pos: posCari(x) }] })) }, orderBy: { dibuat_pada: "desc" }, take: 10, include: { penulis: { select: { nama: true } } } }),
  ]);
  return { kajian, rujukan, catatan: catatan.map((c) => ({ id: c.id, judul: c.judul, isi: c.isi.slice(0, 240), pos: c.pos && rapiPos(c.pos), penulis: c.penulis.nama, kajian_id: c.kajian_id })) };
}

export { dokumenKajian };
