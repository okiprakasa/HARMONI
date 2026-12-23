import { createHash, randomUUID } from "node:crypto";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { ambilPengaturan } from "@/lib/pengaturan";
import { penyimpanan } from "@/lib/penyimpanan";
import type { PenggunaSesi } from "@/lib/sesi";
import { JENIS_DOKUMEN, KLASBAR } from "@/lib/status";
import type { dokumen } from "@/lib/generated/prisma/client";
import { pegangBerkas } from "./permohonan";

const TIPE: Record<string, { mime: string; cocok: (b: Buffer) => boolean }> = {
  pdf: { mime: "application/pdf", cocok: (b) => b.subarray(0, 1024).includes("%PDF-") },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", cocok: zip("word/") },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", cocok: zip("xl/") },
  jpg: { mime: "image/jpeg", cocok: (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) },
  png: { mime: "image/png", cocok: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
};
function zip(isi: string) {
  return (b: Buffer) => b.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 3, 4])) && b.includes(isi);
}

const DOKUMEN_TU = ["permohonan", "lampiran"];

export async function unggah(p: PenggunaSesi, permohonan_id: string, jenis: string, berkas: File) {
  if (!JENIS_DOKUMEN[jenis]) throw new Galat("Jenis dokumen belum dipilih.", 422, "jenis");
  const b = await db.permohonan.findUnique({ where: { id: permohonan_id } });
  if (!b || b.dibatalkan_pada) throw new Galat("Permohonan tidak ditemukan atau sudah dibatalkan.", 404);
  const boleh = p.peran === "tu" ? DOKUMEN_TU.includes(jenis) : pegangBerkas(p, b);
  if (!boleh) throw new Galat("Anda tidak berhak menambah dokumen jenis ini pada berkas ini.", 403);
  const { maks_mb } = await ambilPengaturan("berkas");
  if (!berkas.size) throw new Galat("Berkas kosong. Pilih berkas lain.", 422);
  if (berkas.size > maks_mb * 1_048_576) throw new Galat(`Berkas lebih besar dari ${maks_mb} MB. Perkecil ukurannya lalu unggah lagi.`, 413);
  const akhiran = berkas.name.split(".").at(-1)?.toLowerCase().replace("jpeg", "jpg") ?? "";
  const isi = Buffer.from(await berkas.arrayBuffer());
  const tipe = TIPE[akhiran];
  if (!tipe?.cocok(isi)) throw new Galat("Jenis berkas tidak diterima. Gunakan PDF, DOCX, XLSX, JPG, atau PNG.", 415);
  const hash = createHash("sha256").update(isi).digest("hex");
  if (await db.dokumen.findFirst({ where: { permohonan_id, hash, dibatalkan_pada: null } })) throw new Galat("Berkas yang sama sudah diunggah pada permohonan ini.", 409);
  const kunci_simpan = randomUUID();
  await penyimpanan.simpan(kunci_simpan, isi);
  const d = await db.dokumen.create({
    data: { permohonan_id, jenis, nama_berkas: berkas.name.slice(-200), tipe: tipe.mime, ukuran: isi.length, hash, kunci_simpan, pemilik_id: p.id },
  });
  await catatAudit(db, p, "Mengunggah dokumen", "dokumen", d.id, null, { permohonan_id, jenis, ukuran: d.ukuran });
  return d;
}

/** Berkas yang belum lolos pindai hanya bisa dibuka pengunggahnya. Yang terinfeksi tidak bisa dibuka siapa pun. */
export function alasanTertutup(d: Pick<dokumen, "status_pindai" | "pemilik_id">, p: { id: string }): string | null {
  if (d.status_pindai === "terinfeksi") return "Berkas ini mengandung virus, sehingga tidak bisa dibuka.";
  if (d.status_pindai === "menunggu" && d.pemilik_id !== p.id) return "Berkas ini masih dipindai antivirus. Coba lagi beberapa menit lagi.";
  return null;
}

const INTERNAL = ["shpib", "nota_pengantar"];
export async function jenisDokumenTerlihat(p: PenggunaSesi): Promise<string[]> {
  if (KLASBAR.includes(p.peran)) return Object.keys(JENIS_DOKUMEN);
  if (p.peran !== "ptsp") return [];
  const { ptsp } = await ambilPengaturan("kolom_tampil");
  return Object.keys(JENIS_DOKUMEN).filter((j) => (INTERNAL.includes(j) ? ptsp.catatan : ptsp.dokumen));
}
