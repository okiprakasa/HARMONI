import { catatAudit, SISTEM } from "@/lib/audit";
import { db } from "@/lib/db";
import { kodeGalat } from "@/lib/galat";
import { ambilPadanan, hitungUlang } from "@/lib/layanan/ciri";
import { ambilPengaturan } from "@/lib/pengaturan";
import { penyimpanan } from "@/lib/penyimpanan";
import { aiSiap, usulanAi } from "./ai-lokal";
import { kenaliTag, tebakJenis, tebakNama } from "./aturan";
import { bacaTeks } from "./baca-berkas";

const SIAP = { status_baca: "menunggu" as const, status_pindai: "bersih" as const, dibatalkan_pada: null };

/** Membaca satu berkas yang sudah lolos antivirus, lalu mengusulkan tag. Tidak ada isi berkas yang keluar dari server ini. */
export async function bacaSatu(id: string) {
  const d = await db.dokumen.findFirst({ where: { id, ...SIAP }, include: { kajian: true, permohonan: { select: { kajian: true } } } });
  const kajian = d?.kajian ?? d?.permohonan?.kajian;
  if (!d) return;
  if (!kajian) return void (await db.dokumen.update({ where: { id }, data: { status_baca: "tidak_perlu" } }));
  const atur = await ambilPengaturan("pustaka");
  let hasil: Awaited<ReturnType<typeof bacaTeks>>;
  try {
    hasil = await bacaTeks(await penyimpanan.baca(d.kunci_simpan), d.tipe, atur.ocr_halaman);
  } catch (e) {
    console.error("Berkas tidak terbaca:", kodeGalat(e));
    await db.dokumen.update({ where: { id }, data: { status_baca: "gagal" } });
    return void (await catatAudit(db, SISTEM, "Berkas tidak terbaca", "dokumen", id, null, { kajian_id: kajian.id }));
  }
  const padanan = await ambilPadanan(db), aturan = kenaliTag(hasil.teks, padanan);
  const sudah = new Set(aturan.map((t) => `${t.jenis}|${t.nilai.toLowerCase()}`));
  // AI lokal hanya menambah. Kalau tidak menjawab, tag dari aturan tetap jalan.
  const ai = atur.ai_lokal && aiSiap() ? await usulanAi(hasil.teks, atur.ai_model).catch((e) => (console.error("AI lokal tidak menjawab:", kodeGalat(e)), [])) : [];
  await db.$transaction(async (k) => {
    await k.$queryRaw`SELECT id FROM kajian WHERE id = ${kajian.id}::uuid FOR UPDATE`;
    const arsip = d.jenis === "arsip";
    await k.dokumen.update({ where: { id }, data: { teks: hasil.teks, lewat_ocr: hasil.ocr, status_baca: "terbaca", ...(arsip && { jenis: tebakJenis(hasil.teks) }) } });
    await k.tag.createMany({
      data: [...aturan.map((t) => ({ ...t, asal: "aturan" })), ...ai.filter((t) => !sudah.has(`${t.jenis}|${t.nilai.toLowerCase()}`)).map((t) => ({ ...t, asal: "ai" }))].map((t) => ({ ...t, kajian_id: kajian.id, dokumen_id: id })),
      skipDuplicates: true,
    });
    // Nama sementara dari nama berkas diganti nama barang yang tertulis di dalamnya, selama belum disentuh analis.
    const kini = await k.kajian.findUniqueOrThrow({ where: { id: kajian.id } });
    if (arsip && !kini.diperiksa_pada && kini.nama_barang === tebakNama("", d.nama_berkas)) await k.kajian.update({ where: { id: kajian.id }, data: { nama_barang: tebakNama(hasil.teks, d.nama_berkas) } });
    await hitungUlang(k, kajian.id, padanan);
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
      const d = await db.dokumen.findFirst({ where: { ...SIAP, id: { notIn: gagal } }, orderBy: { diunggah_pada: "asc" }, select: { id: true } });
      if (!d) break;
      await bacaSatu(d.id).catch((e) => { gagal.push(d.id); console.error("Pembacaan belum berhasil:", kodeGalat(e)); });
    }
  } finally {
    g.harmoniBaca = false;
  }
}

/** Dipanggil setelah padanan istilah berubah. */
export async function susunUlangSemua() {
  const padanan = await ambilPadanan(db);
  for (const { id } of await db.kajian.findMany({ where: { dibatalkan_pada: null }, select: { id: true } })) await hitungUlang(db, id, padanan);
}
