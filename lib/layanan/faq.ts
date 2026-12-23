import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db, type Koneksi, type Prisma } from "@/lib/db";
import { Galat } from "@/lib/galat";
import type { PenggunaSesi } from "@/lib/sesi";
import { hariIni, keDate } from "@/lib/waktu";
import { opsional, wajib } from "./skema";

export const skemaFaq = z.object({
  topik: wajib("Topik", 100), pertanyaan: wajib("Pertanyaan", 500), jawaban: wajib("Jawaban", 5000), dasar: wajib("Dasar", 500), catatan: opsional(1000),
});
export type IsianFaq = z.output<typeof skemaFaq>;

/** FAQ yang sudah tayang tetap tampil dengan isi lama sampai perubahannya disetujui. */
export async function simpanFaq(k: Koneksi, id: string | null, d: IsianFaq, p: PenggunaSesi) {
  const lama = id ? await k.faq.findFirst({ where: { id, diarsipkan: null } }) : null;
  if (id && !lama) throw new Galat("FAQ tidak ditemukan.", 404);
  const f = !lama
    ? await k.faq.create({ data: { ...d, status: "menunggu", diusulkan_oleh: p.id, mutakhir: keDate(hariIni()) } })
    : lama.status === "tayang"
      ? await k.faq.update({ where: { id: lama.id }, data: { usulan: d as Prisma.InputJsonValue, diusulkan_oleh: p.id } })
      : await k.faq.update({ where: { id: lama.id }, data: { ...d, status: "menunggu", diusulkan_oleh: p.id } });
  await catatAudit(k, p, lama ? "Mengusulkan perubahan FAQ" : "Mengusulkan FAQ", "faq", f.id, lama && { pertanyaan: lama.pertanyaan, jawaban: lama.jawaban, dasar: lama.dasar }, d);
  return { id: f.id };
}

export async function putuskanFaq(k: Koneksi, id: string, setuju: boolean, p: PenggunaSesi) {
  const f = await k.faq.findFirst({ where: { id, diarsipkan: null } });
  if (!f || (f.status === "tayang" && !f.usulan)) throw new Galat("Tidak ada perubahan yang menunggu persetujuan.", 409);
  const { Prisma } = await import("@/lib/generated/prisma/client");
  const usulan = f.usulan ? skemaFaq.parse(f.usulan) : {};
  await k.faq.update({
    where: { id },
    data: setuju
      ? { ...usulan, usulan: Prisma.DbNull, status: "tayang", disetujui_oleh: p.id, mutakhir: keDate(hariIni()) }
      : f.status === "tayang" ? { usulan: Prisma.DbNull } : { status: "draf" },
  });
  await catatAudit(k, p, setuju ? "Menyetujui FAQ" : "Mengembalikan FAQ", "faq", id, null, usulan);
}

export const topikFaq = async () => (await db.faq.findMany({ where: { diarsipkan: null }, distinct: ["topik"], select: { topik: true }, orderBy: { topik: "asc" } })).map((x) => x.topik);
