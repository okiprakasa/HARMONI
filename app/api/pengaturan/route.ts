import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import type { Prisma } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { transaksi } from "@/lib/layanan/permohonan";
import { tanggal, wajib } from "@/lib/layanan/skema";
import { aiSiap } from "@/lib/pustaka/ai-lokal";
import { barisBerlaku, KOLOM, type Kolom } from "@/lib/pengaturan";
import { rute } from "@/lib/rute";
import { hariIni, isi as teks, keDate } from "@/lib/waktu";

const bulat = (nama: string, min: number, maks: number) => z.coerce.number().int(`${nama} harus angka bulat.`).min(min, `${nama} paling sedikit ${min}.`).max(maks, `${nama} paling banyak ${maks}.`);
const kolom = z.object(Object.fromEntries(Object.keys(KOLOM).map((k) => [k, z.boolean()])) as Record<Kolom, z.ZodBoolean>);
const umum = { berlaku_mulai: tanggal("Tanggal mulai berlaku"), dasar_tertulis: wajib("Dasar tertulis", 500) };

const skema = z.discriminatedUnion("kunci", [
  z.object({
    ...umum, kunci: z.literal("aturan_jam"),
    nilai: z.object({
      acuan_jam: z.enum(["setelah_hasil_lab", "sesuai_bunyi_pmk"]), batas_keputusan: bulat("Batas keputusan", 1, 365), batas_data: bulat("Batas data pemohon", 1, 365),
      batas_ambil_contoh: bulat("Batas ambil barang contoh", 1, 365), peringatan_kuning: bulat("Peringatan kuning", 0, 60),
    }),
  }),
  z.object({
    ...umum, kunci: z.literal("kolom_tampil"),
    nilai: z.object({
      ptsp: kolom,
      // Catatan internal tidak pernah terbuka untuk pihak luar, dan lacak publik tidak membuka dokumen.
      importir: kolom.transform((k) => ({ ...k, catatan: false })),
      publik: kolom.transform((k) => ({ ...k, dokumen: false, catatan: false })),
    }),
  }),
  z.object({
    ...umum, kunci: z.literal("masuk"),
    nilai: z.object({
      domain_pegawai: z.array(z.string().trim().toLowerCase().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, "Domain email tidak dikenali.")).min(1, "Isi paling sedikit satu domain email."),
      otp_menit: bulat("Masa berlaku kode", 1, 60), otp_percobaan: bulat("Percobaan kode", 3, 10), sesi_jam: bulat("Lama sesi", 1, 720),
    }),
  }),
  z.object({ ...umum, kunci: z.literal("lacak"), nilai: z.object({ jendela_menit: bulat("Jendela waktu", 1, 1440), per_ip: bulat("Batas per alamat IP", 3, 1000), per_id: bulat("Batas per ID", 3, 100) }) }),
  z.object({ ...umum, kunci: z.literal("berkas"), nilai: z.object({ maks_mb: bulat("Ukuran berkas", 1, 100), maks_importir_mb: bulat("Jumlah unggahan importir", 1, 5000).default(200) }) }),
  z.object({ ...umum, kunci: z.literal("tiket"), nilai: z.object({ target_jawab_hari: bulat("Target jawaban", 1, 30) }) }),
  z.object({
    ...umum, kunci: z.literal("pustaka"),
    nilai: z.object({ masa_berlaku_tahun: bulat("Masa berlaku PKSI", 1, 20), ocr_halaman: bulat("Halaman hasil pindai", 1, 200), ai_lokal: z.boolean().default(false), ai_model: z.string().trim().max(100).regex(/^[\w.:/-]*$/, "Nama model tidak dikenali.").refine((m) => !/cloud/i.test(m), "Model ini berjalan di luar server. Pilih model yang dipasang di server sendiri.").default("") })
      .refine((n) => !n.ai_lokal || (n.ai_model && aiSiap()), "AI lokal belum bisa dinyalakan. Pasang Ollama di server sendiri, isi OLLAMA_URL, lalu tulis nama modelnya."),
  }),
  z.object({ ...umum, kunci: z.literal("notifikasi"), nilai: z.object({ push: z.boolean(), email: z.boolean(), telegram: z.boolean().default(false), tunda_detik: bulat("Jeda kirim", 0, 3600) }) }),
]);

export const POST = rute({ peran: ["admin"], skema }, ({ p, isi }) =>
  transaksi(async (k) => {
    if (isi.berlaku_mulai < hariIni()) throw new Galat("Tanggal mulai berlaku tidak boleh sebelum hari ini, supaya hitungan berkas lama tidak berubah.", 422, "berlaku_mulai");
    const lama = await barisBerlaku(isi.kunci, undefined, k);
    // Setiap perubahan menjadi baris baru. Baris lama tidak pernah ditimpa.
    await k.pengaturan.create({ data: { kunci: isi.kunci, nilai: isi.nilai as Prisma.InputJsonValue, berlaku_mulai: keDate(isi.berlaku_mulai), dasar_tertulis: isi.dasar_tertulis, pelaku_id: p.id } });
    await catatAudit(k, p, "Mengubah pengaturan", "pengaturan", isi.kunci, { nilai: lama.nilai, berlaku_mulai: teks(lama.berlaku_mulai) }, isi);
  }),
);
