import { z } from "zod";
import { catatAudit, SISTEM } from "@/lib/audit";
import { db, DbNull, type Koneksi, type Prisma } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { hashKode } from "@/lib/kripto";
import { kabariPegawai } from "@/lib/notifikasi";
import { rapiPos, ratakan, type Keadaan } from "@/lib/pustaka/aturan";
import type { PenggunaSesi } from "@/lib/sesi";
import { digitPos } from "@/lib/status";
import { dokumenKajian } from "./ciri";
import { kunciKajian, masaBerlaku, pokokKajian, SERTA_KAJIAN, type KajianSerta } from "./kajian";
import { skemaPutusan } from "./faq";
import { kabariSemua, kasiUntuk } from "./penerima";
import { wajib } from "./skema";

export const skemaRingkasan = z.object({
  jenis_barang: wajib("Jenis barang", 300), alasan: wajib("Alasan singkat", 1000),
  pos: z.string({ error: "Pos belum diisi." }).transform(digitPos).refine((s) => [4, 6, 8].includes(s.length), "Pos harus 4, 6, atau 8 digit."),
});
export type IsianRingkasan = z.output<typeof skemaRingkasan>;
export { skemaPutusan };

export const sidikRingkasan = (f: IsianRingkasan) => hashKode("ringkasan", JSON.stringify([f.jenis_barang, f.pos, f.alasan])).slice(0, 32);
export const isiRingkasan = (f: IsianRingkasan & { usulan: unknown }): IsianRingkasan => (f.usulan ? skemaRingkasan.parse(f.usulan) : { jenis_barang: f.jenis_barang, pos: f.pos, alasan: f.alasan });
export const ringkasanMenunggu = { alasan_kembali: null, kajian: { dibatalkan_pada: null }, OR: [{ status: "menunggu" as const }, { status: "tayang" as const, usulan: { not: DbNull } }] };

/** Nama perusahaan dan merek, dari permohonannya atau dari baris yang menyebutnya di berkas arsip. */
async function rahasiaLembar(k: Koneksi, d: KajianSerta) {
  const teks = (await k.dokumen.findMany({ where: { ...dokumenKajian(d), status_baca: "terbaca" }, select: { teks: true } })).map((x) => x.teks ?? "");
  const baris = (label: string) => teks.flatMap((t) => [...t.matchAll(new RegExp(String.raw`(?:${label})[ \t]{0,20}[:\t][ \t]{0,20}([^\n\t]{3,120})`, "gi"))].map((m) => m[1]!)).slice(0, 40);
  return { perusahaan: [d.permohonan?.importir.nama, ...baris("nama perusahaan|perusahaan|pemohon|importir|nama importir")], merek: [d.permohonan?.merek, ...baris("merek|merk|brand|merek dan tipe")] };
}
/** Nama perusahaan, merek, dan kadar tidak boleh sampai ke PTSP. Persetujuan Kasi tetap penjaga utamanya. */
export function bocor(d: IsianRingkasan, b: { perusahaan?: (string | null | undefined)[]; merek?: (string | null | undefined)[] }): string | null {
  const teks = ratakan(`${d.jenis_barang} ${d.alasan}`);
  const perusahaan = (b.perusahaan ?? []).map((x) => ratakan((x ?? "").replace(/\b(?:PT|CV|UD|Tbk|Persero)\b\.?/gi, " "))).filter((x) => x.trim().length > 2);
  if (perusahaan.some((x) => teks.includes(x)) || /\b(?:PT|CV|UD)\b\.?\s+[A-Z]/.test(`${d.jenis_barang} ${d.alasan}`)) return "Ringkasan tidak boleh memuat nama perusahaan.";
  const merek = (b.merek ?? []).flatMap((x) => (x ?? "").split(/[,;/\n]+/)).map((x) => ratakan(x.replace(/^\s*(?:merek|merk|brand|tipe|type|model)\s*:?/i, ""))).filter((x) => x.trim().length > 2);
  if (merek.some((x) => teks.includes(x))) return "Ringkasan tidak boleh memuat merek atau tipe barang.";
  if (/\d\s*(?:%|persen)/i.test(`${d.jenis_barang} ${d.alasan}`)) return "Ringkasan tidak boleh memuat kadar. Kadar termasuk data teknis importir.";
  return null;
}

export async function simpanRingkasan(k: Koneksi, kajian_id: string, d: IsianRingkasan, p: PenggunaSesi) {
  const lembar = await kunciKajian(k, kajian_id);
  const masalah = bocor(d, await rahasiaLembar(k, lembar));
  if (masalah) throw new Galat(masalah, 422, "alasan");
  const lama = await k.ringkasan.findUnique({ where: { kajian_id } });
  const dasar = { diusulkan_oleh: p.id, alasan_kembali: null };
  const r = !lama ? await k.ringkasan.create({ data: { kajian_id, ...d, ...dasar } })
    : await k.ringkasan.update({ where: { kajian_id }, data: lama.status === "tayang" ? { usulan: d as Prisma.InputJsonValue, ...dasar } : { ...d, status: "menunggu", ...dasar } });
  await catatAudit(k, p, "Mengusulkan ringkasan untuk PTSP", "ringkasan", r.id, lama && { jenis_barang: lama.jenis_barang, pos: lama.pos, alasan: lama.alasan }, d);
  await kabariSemua(k, await kasiUntuk(k, p.seksi), { judul: "Ringkasan untuk PTSP", isi: "Ada ringkasan kajian yang menunggu persetujuan. Buka HARMONI untuk membacanya.", tautan: "/pustaka/ringkasan" }, p.id);
}

export async function putuskanRingkasan(k: Koneksi, kajian_id: string, d: z.output<typeof skemaPutusan>, p: PenggunaSesi) {
  const lembar = await kunciKajian(k, kajian_id);
  const r = await k.ringkasan.findFirst({ where: { kajian_id, ...ringkasanMenunggu } });
  if (!r) throw new Galat("Tidak ada ringkasan yang menunggu persetujuan.", 409);
  const isi = isiRingkasan(r);
  if (d.setuju && d.sidik !== sidikRingkasan(isi)) throw new Galat("Isinya baru saja diubah pengusul. Muat ulang halaman, lalu baca lagi sebelum menyetujui.", 409);
  // Berkasnya mungkin baru terbaca setelah ringkasan diajukan.
  const masalah = d.setuju && bocor(isi, await rahasiaLembar(k, lembar));
  if (masalah) throw new Galat(`${masalah} Kembalikan ke pengusul supaya diperbaiki.`, 422);
  await k.ringkasan.update({
    where: { kajian_id },
    data: d.setuju ? { ...isi, usulan: DbNull, alasan_kembali: null, status: "tayang", disetujui_oleh: p.id, disetujui_pada: new Date() } : { alasan_kembali: d.alasan, ...(r.status === "tayang" ? {} : { status: "draf" }) },
  });
  await catatAudit(k, p, d.setuju ? "Menyetujui ringkasan untuk PTSP" : "Mengembalikan ringkasan", "ringkasan", r.id, null, d.setuju ? isi : { alasan: d.alasan });
  if (r.diusulkan_oleh !== p.id) await kabariPegawai(k, r.diusulkan_oleh, { judul: "Ringkasan untuk PTSP", isi: d.setuju ? "Ringkasan Anda sudah tampil untuk PTSP." : "Ringkasan Anda dikembalikan dengan alasan. Buka HARMONI untuk membacanya.", tautan: `/pustaka/${kajian_id}` });
}

/** Nama perusahaan atau merek bisa baru diketahui belakangan: lembarnya ditautkan, digabungkan, atau berkasnya baru terbaca. */
export async function periksaTayang(k: Koneksi, kajian_id: string) {
  const r = await k.ringkasan.findFirst({ where: { kajian_id, status: "tayang" } });
  const lembar = r && await k.kajian.findFirst({ where: { id: kajian_id, dibatalkan_pada: null }, omit: { teks_cari: true }, include: SERTA_KAJIAN });
  const masalah = r && lembar && bocor(r, await rahasiaLembar(k, lembar));
  if (!masalah) return;
  await k.ringkasan.update({ where: { kajian_id }, data: { status: "draf", usulan: DbNull, alasan_kembali: `${masalah} Diturunkan oleh sistem setelah data lembarnya berubah.` } });
  await catatAudit(k, SISTEM, "Menurunkan ringkasan dari PTSP", "ringkasan", r.id, null, { alasan: masalah });
  await kabariPegawai(k, r.diusulkan_oleh, { judul: "Ringkasan untuk PTSP", isi: "Ringkasan Anda tidak lagi tampil untuk PTSP dan perlu diperbaiki. Buka HARMONI untuk membaca alasannya.", tautan: `/pustaka/${kajian_id}` });
}

export async function cabutRingkasan(k: Koneksi, kajian_id: string, alasan: string, p: PenggunaSesi) {
  const { count } = await k.ringkasan.updateMany({ where: { kajian_id, status: "tayang" }, data: { status: "draf", usulan: DbNull, alasan_kembali: alasan } });
  if (!count) throw new Galat("Ringkasan ini tidak sedang tampil.", 409);
  await catatAudit(k, p, "Mencabut ringkasan dari PTSP", "kajian", kajian_id, null, { alasan });
}

export type RingkasanTayang = { id: string; jenis_barang: string; pos: string; alasan: string; keadaan: Keadaan };
/** Hanya kolom ini yang keluar untuk PTSP: tanpa nomor, perusahaan, atau tautan ke kajiannya. */
export async function ringkasanTayang(): Promise<RingkasanTayang[]> {
  const [daftar, tahun] = await Promise.all([db.ringkasan.findMany({ where: { status: "tayang", kajian: { dibatalkan_pada: null } }, include: { kajian: { omit: { teks_cari: true }, include: SERTA_KAJIAN } }, orderBy: [{ pos: "asc" }, { jenis_barang: "asc" }] }), masaBerlaku()]);
  return daftar.map((r) => ({ id: r.id, jenis_barang: r.jenis_barang, pos: rapiPos(r.pos), alasan: r.alasan, keadaan: pokokKajian(r.kajian, tahun).keadaan }));
}
