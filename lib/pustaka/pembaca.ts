import { catatAudit, SISTEM } from "@/lib/audit";
import { db } from "@/lib/db";
import { kodeGalat } from "@/lib/galat";
import { ambilPadanan, hitungUlang } from "@/lib/layanan/ciri";
import { periksaTayang } from "@/lib/layanan/ringkasan";
import { ambilPengaturan } from "@/lib/pengaturan";
import { penyimpanan } from "@/lib/penyimpanan";
import { aiSiap, usulanAi } from "./ai-lokal";
import { kenaliTag, tebakJenis, tebakNama } from "./aturan";
import { bacaTeks } from "./baca-berkas";

const MAKS_COBA = 3;
/** Gangguan server, bukan salah berkasnya: diska penuh, izin, atau alat pembaca yang belum terpasang. */
const gangguan = (e: unknown) => { const { code, syscall } = e as { code?: unknown; syscall?: string }; return ["ENOSPC", "EIO", "EMFILE", "EACCES", "ENOMEM"].includes(String(code)) || (code === "ENOENT" && Boolean(syscall?.startsWith("spawn"))); };
class Gangguan extends Error {}
const SIAP = { status_baca: "menunggu" as const, status_pindai: "bersih" as const, dibatalkan_pada: null };

/** Membaca satu berkas yang sudah lolos antivirus, lalu mengusulkan tag. Tidak ada isi berkas yang keluar dari server ini. */
export async function bacaSatu(id: string) {
  const d = await db.dokumen.findFirst({ where: { id, ...SIAP }, omit: { teks: true }, include: { kajian: { select: { id: true } }, permohonan: { select: { kajian: { select: { id: true } } } } } });
  const kajian = d?.kajian ?? d?.permohonan?.kajian;
  if (!d) return;
  if (!kajian) return void (await db.dokumen.update({ where: { id }, data: { status_baca: "tidak_perlu" } }));
  // Dicatat sebelum dibaca. Berkas yang sampai mematikan aplikasi tidak dibaca terus setiap kali aplikasi menyala lagi.
  const gagal = async () => {
    await db.dokumen.update({ where: { id }, data: { status_baca: "gagal" } });
    await catatAudit(db, SISTEM, "Berkas tidak terbaca", "dokumen", id, null, { kajian_id: kajian.id });
  };
  if (d.percobaan_baca >= MAKS_COBA) return gagal();
  await db.dokumen.update({ where: { id }, data: { percobaan_baca: { increment: 1 } } });
  const atur = await ambilPengaturan("pustaka");
  let hasil: Awaited<ReturnType<typeof bacaTeks>>;
  try {
    hasil = await bacaTeks(await penyimpanan.baca(d.kunci_simpan), d.tipe, atur.ocr_halaman);
  } catch (e) {
    console.error("Berkas tidak terbaca:", kodeGalat(e));
    if (!gangguan(e)) return gagal();
    await db.dokumen.update({ where: { id }, data: { percobaan_baca: { decrement: 1 } } });
    throw new Gangguan("Server belum siap membaca berkas.", { cause: e });
  }
  const padanan = await ambilPadanan(db), aturan = kenaliTag(hasil.teks, padanan);
  const sudah = new Set(aturan.map((t) => `${t.jenis}|${t.nilai.toLowerCase()}`));
  // AI lokal hanya menambah. Kalau tidak menjawab, tag dari aturan tetap jalan.
  const ai = atur.ai_lokal && aiSiap() ? await usulanAi(hasil.teks, atur.ai_model).catch((e) => (console.error("AI lokal tidak menjawab:", kodeGalat(e)), [])) : [];
  await db.$transaction(async (k) => {
    // Selama berkas dibaca, lembarnya bisa saja digabungkan atau berkasnya ditarik.
    await k.$queryRaw`SELECT id FROM dokumen WHERE id = ${id}::uuid FOR UPDATE`;
    const lembar = await k.dokumen.findUniqueOrThrow({ where: { id }, select: { dibatalkan_pada: true, kajian: { select: { id: true } }, permohonan: { select: { kajian: { select: { id: true } } } } } });
    const tujuan = lembar.kajian?.id ?? lembar.permohonan?.kajian?.id;
    if (lembar.dibatalkan_pada || !tujuan) return;
    const arsip = d.jenis === "arsip";
    await k.dokumen.update({ where: { id }, data: { teks: hasil.teks, lewat_ocr: hasil.ocr, status_baca: "terbaca", ...(arsip && { jenis: tebakJenis(hasil.teks) }) } });
    await k.tag.createMany({
      data: [...aturan.map((t) => ({ ...t, asal: "aturan" })), ...ai.filter((t) => !sudah.has(`${t.jenis}|${t.nilai.toLowerCase()}`)).map((t) => ({ ...t, asal: "ai" }))].map((t) => ({ ...t, kajian_id: tujuan, dokumen_id: id })),
      skipDuplicates: true,
    });
    // Nama sementara dari nama berkas diganti nama barang yang tertulis di dalamnya, selama belum disentuh analis.
    const kini = await k.kajian.findUniqueOrThrow({ where: { id: tujuan }, omit: { teks_cari: true } });
    if (arsip && !kini.diperiksa_pada && kini.nama_barang === tebakNama("", d.nama_berkas)) await k.kajian.update({ where: { id: tujuan }, data: { nama_barang: tebakNama(hasil.teks, d.nama_berkas) } });
    await hitungUlang(k, tujuan, padanan);
    await periksaTayang(k, tujuan);
  }, { timeout: 30_000 });
}

const g = globalThis as { harmoniBaca?: boolean };
/** Satu per satu dan paling lama sepuluh menit, supaya OCR ratusan berkas tidak menghambat pekerjaan lain. */
export async function bacaSemua() {
  if (g.harmoniBaca) return;
  g.harmoniBaca = true;
  const mulai = Date.now(), gagal: string[] = [];
  try {
    while (Date.now() - mulai < 600_000) {
      const d = await db.dokumen.findFirst({ where: { ...SIAP, id: { notIn: gagal } }, orderBy: [{ percobaan_baca: "asc" }, { diunggah_pada: "asc" }], select: { id: true } });
      if (!d) break;
      const lanjut = await bacaSatu(d.id).then(() => true, (e) => { gagal.push(d.id); console.error("Pembacaan belum berhasil:", kodeGalat(e)); return !(e instanceof Gangguan); });
      if (!lanjut) break;
    }
  } finally {
    g.harmoniBaca = false;
  }
}

/** Dipanggil setelah padanan istilah berubah. */
export async function susunUlangSemua() {
  const padanan = await ambilPadanan(db);
  for (const { id } of await db.kajian.findMany({ where: { dibatalkan_pada: null }, select: { id: true } })) await db.$transaction((k) => hitungUlang(k, id, padanan));
}
