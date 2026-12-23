import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db, DbNull, type Koneksi, type Prisma } from "@/lib/db";
import { Galat } from "@/lib/galat";
import type { PenggunaSesi } from "@/lib/sesi";
import { hariIni, keDate } from "@/lib/waktu";
import { kabariPegawai } from "@/lib/notifikasi";
import { hashKode } from "@/lib/kripto";
import { kabariSemua, kasiUntuk } from "./penerima";
import { opsional, wajib } from "./skema";

export const skemaFaq = z.object({
  topik: wajib("Topik", 100), pertanyaan: wajib("Pertanyaan", 500), jawaban: wajib("Jawaban", 5000), dasar: wajib("Dasar", 500), catatan: opsional(1000),
});
export type IsianFaq = z.output<typeof skemaFaq>;

/** Sidik isi yang sedang diusulkan. Persetujuan hanya berlaku untuk isi yang benar-benar dibaca. */
export const sidikFaq = (f: IsianFaq) => hashKode("faq", JSON.stringify([f.topik, f.pertanyaan, f.jawaban, f.dasar, f.catatan ?? null])).slice(0, 32);
export const isiUsulan = (f: IsianFaq & { usulan: unknown }): IsianFaq => (f.usulan ? skemaFaq.parse(f.usulan) : f);
/** Usulan yang dikembalikan tetap tersimpan bersama alasannya sampai diajukan lagi. */
export const menungguKasi = { diarsipkan: null, alasan_kembali: null, OR: [{ status: "menunggu" as const }, { status: "tayang" as const, usulan: { not: DbNull } }] };

/** FAQ yang sudah tayang tetap tampil dengan isi lama sampai perubahannya disetujui. */
export async function simpanFaq(k: Koneksi, id: string | null, d: IsianFaq, p: PenggunaSesi) {
  const lama = id ? await k.faq.findFirst({ where: { id, diarsipkan: null } }) : null;
  if (id && !lama) throw new Galat("FAQ tidak ditemukan.", 404);
  const f = !lama
    ? await k.faq.create({ data: { ...d, status: "menunggu", diusulkan_oleh: p.id, mutakhir: keDate(hariIni()) } })
    : lama.status === "tayang"
      ? await k.faq.update({ where: { id: lama.id }, data: { usulan: d as Prisma.InputJsonValue, diusulkan_oleh: p.id, alasan_kembali: null } })
      : await k.faq.update({ where: { id: lama.id }, data: { ...d, status: "menunggu", diusulkan_oleh: p.id, alasan_kembali: null } });
  await catatAudit(k, p, lama ? "Mengusulkan perubahan FAQ" : "Mengusulkan FAQ", "faq", f.id, lama && { pertanyaan: lama.pertanyaan, jawaban: lama.jawaban, dasar: lama.dasar }, d);
  await kabariSemua(k, await kasiUntuk(k, p.seksi), { judul: "Usulan FAQ", isi: "Ada usulan FAQ yang menunggu persetujuan. Buka HARMONI untuk membacanya.", tautan: "/faq/kelola" }, p.id);
  return { id: f.id };
}

export const skemaPutusan = z.discriminatedUnion("setuju", [
  z.object({ setuju: z.literal(true), sidik: z.string().max(64) }),
  z.object({ setuju: z.literal(false), alasan: wajib("Alasan", 1000) }),
]);

export async function putuskanFaq(k: Koneksi, id: string, d: z.output<typeof skemaPutusan>, p: PenggunaSesi) {
  await k.$queryRaw`SELECT id FROM faq WHERE id = ${id}::uuid FOR UPDATE`;
  const f = await k.faq.findFirst({ where: { id, ...menungguKasi } });
  if (!f) throw new Galat("Tidak ada perubahan yang menunggu persetujuan.", 409);
  const isi = isiUsulan(f);
  if (d.setuju && d.sidik !== sidikFaq(isi)) throw new Galat("Isinya baru saja diubah pengusul. Muat ulang halaman, lalu baca lagi sebelum menyetujui.", 409);
  await k.faq.update({
    where: { id },
    data: d.setuju
      ? { ...(f.usulan ? isi : {}), usulan: DbNull, alasan_kembali: null, status: "tayang", disetujui_oleh: p.id, mutakhir: keDate(hariIni()) }
      : { alasan_kembali: d.alasan, ...(f.status === "tayang" ? {} : { status: "draf" }) },
  });
  await catatAudit(k, p, d.setuju ? "Menyetujui FAQ" : "Mengembalikan FAQ", "faq", id, null, d.setuju ? { pertanyaan: isi.pertanyaan } : { alasan: d.alasan });
  if (f.diusulkan_oleh && f.diusulkan_oleh !== p.id)
    await kabariPegawai(k, f.diusulkan_oleh, { judul: "Usulan FAQ", isi: d.setuju ? "Usulan FAQ Anda sudah tayang. Buka HARMONI untuk melihatnya." : "Usulan FAQ Anda dikembalikan dengan alasan. Buka HARMONI untuk membacanya.", tautan: "/faq/kelola" });
}

export const topikFaq = async () => (await db.faq.findMany({ where: { diarsipkan: null }, distinct: ["topik"], select: { topik: true }, orderBy: { topik: "asc" } })).map((x) => x.topik);
