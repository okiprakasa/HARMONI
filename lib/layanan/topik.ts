import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db, type Koneksi } from "@/lib/db";
import { Galat } from "@/lib/galat";
import type { Peran } from "@/lib/generated/prisma/enums";
import { JENIS_NASKAH, kunciNaskah, rapiTag, type JenisNaskah } from "@/lib/pustaka/topik";
import type { PenggunaSesi } from "@/lib/sesi";
import { keDate } from "@/lib/waktu";
import { uuidSah } from "./kajian";
import { opsional, tanggalOpsional, wajib } from "./skema";

/** Topik hanya untuk analis dan Kasi. TU, PTSP, importir, dan admin tidak pernah melihatnya. */
export const PEMAKAI_TOPIK: Peran[] = ["pelaksana", "kasi"];
export const terlihat = (p: PenggunaSesi) => ({ dibatalkan_pada: null, OR: [{ pemilik_id: p.id }, { dibagikan: true }] });
const HIDUP = { dibatalkan_pada: null };

const jenis = z.enum(Object.keys(JENIS_NASKAH) as [JenisNaskah, ...JenisNaskah[]]);
const nomor = z.string().trim().max(100).nullish().transform((s) => s?.replace(/\s+/g, " ").toUpperCase() || null);
const naskah = z.object({
  nomor, hal: wajib("Hal naskah", 600), jenis, asal: z.enum(["masuk", "keluar"]), urgensi: opsional(30), tanggal: tanggalOpsional("Tanggal naskah"),
  tanggal_surat: tanggalOpsional("Tanggal surat"), id_nadine: z.string().regex(/^\d{5,12}$/).nullish().transform((s) => s ?? null), tag: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
}).refine((n) => n.nomor || n.id_nadine, "Naskah harus punya nomor surat atau ID Nadine.");
export type IsianNaskah = z.output<typeof naskah>;
const daftarNaskah = z.array(naskah).min(1, "Belum ada naskah yang dipilih.").max(200, "Paling banyak 200 naskah sekali simpan.");
const nama = wajib("Nama topik", 80).refine((s) => rapiTag(s).length > 0, "Nama topik belum diisi.");

export const skemaTopik = z.object({ nama, keterangan: opsional(500) });
export const skemaTempel = z.object({ kelompok: z.array(z.object({ nama, naskah: daftarNaskah })).min(1, "Belum ada topik yang dipilih.").max(30) });
export const skemaNaskah = z.object({ naskah: daftarNaskah });
export const skemaUbahNaskah = z.object({ naskah_id: z.uuid(), jenis, tanggal: tanggalOpsional("Tanggal naskah") });
const tindak = z.object({ isi: wajib("Tindak lanjut", 600), pelaku: opsional(150), tenggat: tanggalOpsional("Tenggat") });
export const skemaTindak = tindak.extend({ naskah_id: z.union([z.literal("").transform(() => null), z.uuid()]).nullish().transform((x) => x ?? null) });
export const skemaIsi = z.object({
  naskah_id: z.uuid().nullish(), naskah: naskah.nullish(), tanggal_surat: tanggalOpsional("Tanggal surat"),
  rujukan: z.array(wajib("Nomor rujukan", 100)).max(30).default([]), tindak: z.array(tindak).max(20).default([]),
}).refine((d) => d.naskah_id || d.naskah, "Pilih dulu naskah yang dibaca.");

/** Mengunci topiknya, supaya dua simpanan yang bersamaan tidak saling menimpa. Topik yang dibagikan tetap hanya diubah pemiliknya. */
async function kunciTopik(k: Koneksi, id: string, p: PenggunaSesi) {
  if (uuidSah(id)) await k.$queryRaw`SELECT 1 FROM topik WHERE id = ${id}::uuid FOR UPDATE`;
  const t = uuidSah(id) ? await k.topik.findFirst({ where: { id, ...terlihat(p) } }) : null;
  if (!t) throw new Galat("Topik tidak ditemukan.", 404);
  if (t.pemilik_id !== p.id) throw new Galat("Hanya pemiliknya yang bisa mengubah topik ini.", 403);
  return t;
}
const satukan = (...d: string[][]) => [...new Set(d.flat())];
const kembar = (a: { nama: string }, b: string) => rapiTag(a.nama) === rapiTag(b);
async function namaBebas(k: Koneksi, p: PenggunaSesi, d: string, id?: string) {
  if ((await k.topik.findMany({ where: { pemilik_id: p.id, ...HIDUP }, select: { id: true, nama: true } })).some((t) => t.id !== id && kembar(t, d))) throw new Galat("Anda sudah punya topik dengan nama itu.", 409, "nama");
}

export async function buatTopik(k: Koneksi, d: z.output<typeof skemaTopik>, p: PenggunaSesi) {
  await namaBebas(k, p, d.nama);
  const { id } = await k.topik.create({ data: { ...d, pemilik_id: p.id } });
  // Nama topik dan hal naskah tidak ikut dicatat, karena log audit dibaca admin.
  await catatAudit(k, p, "Membuat topik", "topik", id);
  return { id };
}
export async function ubahTopik(k: Koneksi, id: string, d: z.output<typeof skemaTopik>, p: PenggunaSesi) {
  await kunciTopik(k, id, p);
  await namaBebas(k, p, d.nama, id);
  await k.topik.update({ where: { id }, data: d });
  await catatAudit(k, p, "Mengubah topik", "topik", id);
}
export async function aturTopik(k: Koneksi, id: string, d: { dibagikan?: boolean; selesai?: boolean; hapus?: boolean }, p: PenggunaSesi) {
  await kunciTopik(k, id, p);
  await k.topik.update({ where: { id }, data: { dibagikan: d.dibagikan, selesai_pada: d.selesai === undefined ? undefined : d.selesai ? new Date() : null, dibatalkan_pada: d.hapus ? new Date() : undefined } });
  await catatAudit(k, p, d.hapus ? "Menarik topik" : d.selesai !== undefined ? (d.selesai ? "Menutup topik" : "Membuka lagi topik") : d.dibagikan ? "Membagikan topik ke Klasbar" : "Berhenti membagikan topik", "topik", id);
}

/** Naskah yang sudah ada dilengkapi, bukan digandakan. Yang pernah ditarik muncul lagi bila ditempel lagi. */
async function masukkan(k: Koneksi, topik_id: string, daftar: IsianNaskah[]) {
  let baru = 0;
  const ada = new Map((await k.naskah_topik.findMany({ where: { topik_id } })).map((n) => [n.kunci, n]));
  // Naskah yang dulu belum bernomor dikenali lagi dari ID-nya setelah bernomor.
  const perId = new Map([...ada.values()].flatMap((n) => n.id_nadine.map((i) => [i, n] as const)));
  for (const { tanggal, tanggal_surat, id_nadine, ...n } of daftar) {
    const kunci = kunciNaskah(n.nomor, id_nadine), lama = ada.get(kunci) ?? (id_nadine ? perId.get(id_nadine) : undefined), ids = id_nadine ? [id_nadine] : [];
    if (!lama) {
      const x = await k.naskah_topik.create({ data: { ...n, topik_id, kunci, tanggal: tanggal ? keDate(tanggal) : null, tanggal_surat: tanggal_surat ? keDate(tanggal_surat) : null, id_nadine: ids, rujukan: [] } });
      ada.set(kunci, x); for (const i of ids) perId.set(i, x);
      baru++;
      continue;
    }
    if (lama.dibatalkan_pada) baru++;
    // Nomor yang baru terbit dipakai, kecuali nomor itu sudah tercatat sebagai naskah lain.
    const bernomor = !lama.nomor && n.nomor && !ada.has(kunci) ? { nomor: n.nomor, kunci } : {};
    const x = await k.naskah_topik.update({ where: { id: lama.id }, data: {
      ...bernomor, hal: n.hal.length > lama.hal.length ? n.hal : lama.hal, tanggal: lama.tanggal ?? (tanggal ? keDate(tanggal) : null), tanggal_surat: lama.tanggal_surat ?? (tanggal_surat ? keDate(tanggal_surat) : null),
      urgensi: lama.urgensi ?? n.urgensi, id_nadine: satukan(lama.id_nadine, ids), tag: satukan(lama.tag, n.tag), dibatalkan_pada: null,
    } });
    ada.set(x.kunci, x);
  }
  return baru;
}
export async function tambahNaskah(k: Koneksi, id: string, d: z.output<typeof skemaNaskah>, p: PenggunaSesi) {
  await kunciTopik(k, id, p);
  const baru = await masukkan(k, id, d.naskah);
  await catatAudit(k, p, "Menambah naskah ke topik", "topik", id, null, { jumlah: baru });
  return { baru, sudah: d.naskah.length - baru };
}
/** Satu tempelan untuk beberapa topik. Topik yang belum ada dibuat, dan yang sudah ada ditambah isinya. */
export async function tempelTopik(k: Koneksi, d: z.output<typeof skemaTempel>, p: PenggunaSesi) {
  const milik = await k.topik.findMany({ where: { pemilik_id: p.id, ...HIDUP }, select: { id: true, nama: true } });
  let baru = 0, terakhir = "";
  for (const g of d.kelompok) {
    const t = milik.find((x) => kembar(x, g.nama)) ?? { ...(await buatTopik(k, { nama: g.nama, keterangan: null }, p)), nama: g.nama };
    if (!milik.includes(t)) milik.push(t);
    baru += (await tambahNaskah(k, t.id, g, p)).baru;
    terakhir = t.id;
  }
  return { baru, topik: d.kelompok.length, id: d.kelompok.length === 1 ? terakhir : null };
}

async function naskahMilik(k: Koneksi, topik_id: string, id: string) {
  const n = await k.naskah_topik.findFirst({ where: { id, topik_id, ...HIDUP } });
  if (!n) throw new Galat("Naskah tidak ada di topik ini. Muat ulang halaman lalu coba lagi.", 404);
  return n;
}
export async function ubahNaskah(k: Koneksi, id: string, d: z.output<typeof skemaUbahNaskah>, p: PenggunaSesi) {
  await kunciTopik(k, id, p);
  await naskahMilik(k, id, d.naskah_id);
  await k.naskah_topik.update({ where: { id: d.naskah_id }, data: { jenis: d.jenis, tanggal: d.tanggal ? keDate(d.tanggal) : null } });
  await catatAudit(k, p, "Mengubah naskah di topik", "topik", id, null, { naskah_id: d.naskah_id });
}
export async function tarikNaskah(k: Koneksi, id: string, naskah_id: string, p: PenggunaSesi) {
  await kunciTopik(k, id, p);
  await naskahMilik(k, id, naskah_id);
  await k.naskah_topik.update({ where: { id: naskah_id }, data: { dibatalkan_pada: new Date() } });
  await catatAudit(k, p, "Mengeluarkan naskah dari topik", "topik", id, null, { naskah_id });
}
const kunciTindak = (t: { isi: string; pelaku: string | null; tenggat: Date | null }) => JSON.stringify([t.isi, t.pelaku ?? ""].map((s) => s.toLowerCase().replace(/\s+/g, " ").trim()).concat(t.tenggat?.toISOString().slice(0, 10) ?? ""));
/** Hasil bacaan isi surat yang sudah diperiksa pengguna. Suratnya sendiri tidak disimpan, dan tindak lanjut yang sudah tercatat tidak digandakan. */
export async function simpanIsi(k: Koneksi, id: string, d: z.output<typeof skemaIsi>, p: PenggunaSesi) {
  await kunciTopik(k, id, p);
  if (!d.naskah_id) await masukkan(k, id, [d.naskah!]);
  const n = d.naskah_id ? await naskahMilik(k, id, d.naskah_id) : await k.naskah_topik.findFirstOrThrow({ where: { topik_id: id, ...HIDUP, OR: [{ kunci: kunciNaskah(d.naskah!.nomor, d.naskah!.id_nadine) }, ...(d.naskah!.id_nadine ? [{ id_nadine: { has: d.naskah!.id_nadine } }] : [])] } });
  await k.naskah_topik.update({ where: { id: n.id }, data: { rujukan: satukan(n.rujukan, d.rujukan.map((r) => r.toUpperCase())), dibaca_pada: new Date(), ...(d.tanggal_surat && { tanggal_surat: keDate(d.tanggal_surat) }) } });
  const ada = new Set((await k.tindak_lanjut.findMany({ where: { naskah_id: n.id, ...HIDUP } })).map(kunciTindak));
  const baru = d.tindak.map((t) => ({ ...t, tenggat: t.tenggat ? keDate(t.tenggat) : null, topik_id: id, naskah_id: n.id })).filter((t) => { const x = kunciTindak(t); return !ada.has(x) && ada.add(x); });
  await k.tindak_lanjut.createMany({ data: baru });
  await catatAudit(k, p, "Mencatat isi naskah di topik", "topik", id, null, { naskah_id: n.id, rujukan: d.rujukan.length, tindak_lanjut: baru.length });
  return { baru: baru.length, sudah: d.tindak.length - baru.length };
}
export async function tambahTindak(k: Koneksi, id: string, d: z.output<typeof skemaTindak>, p: PenggunaSesi) {
  await kunciTopik(k, id, p);
  if (d.naskah_id) await naskahMilik(k, id, d.naskah_id);
  const t = await k.tindak_lanjut.create({ data: { ...d, tenggat: d.tenggat ? keDate(d.tenggat) : null, topik_id: id } });
  await catatAudit(k, p, "Menambah tindak lanjut", "topik", id, null, { tindak_id: t.id });
}
export async function aturTindak(k: Koneksi, id: string, d: { tindak_id: string; selesai?: boolean; hapus?: boolean }, p: PenggunaSesi) {
  await kunciTopik(k, id, p);
  const { count } = await k.tindak_lanjut.updateMany({ where: { id: d.tindak_id, topik_id: id, ...HIDUP }, data: d.hapus ? { dibatalkan_pada: new Date() } : { selesai_pada: d.selesai ? new Date() : null } });
  if (!count) throw new Galat("Tindak lanjut tidak ditemukan. Muat ulang halaman lalu coba lagi.", 404);
  await catatAudit(k, p, d.hapus ? "Menghapus tindak lanjut" : d.selesai ? "Menyelesaikan tindak lanjut" : "Membuka lagi tindak lanjut", "topik", id, null, { tindak_id: d.tindak_id });
}

/** Tindak lanjut yang belum selesai di topik milik sendiri yang masih berjalan, yang tenggatnya paling dekat lebih dulu. */
export const tindakTerbuka = (p: PenggunaSesi) => db.tindak_lanjut.findMany({
  where: { ...HIDUP, selesai_pada: null, tenggat: { not: null }, topik: { pemilik_id: p.id, ...HIDUP, selesai_pada: null } }, orderBy: [{ tenggat: "asc" }, { id: "asc" }], take: 50,
  select: { id: true, isi: true, pelaku: true, tenggat: true, topik: { select: { id: true, nama: true } } },
});
