import { z } from "zod";
import { digitPos } from "@/lib/status";
import { tanggalSah } from "@/lib/waktu";

export const wajib = (nama: string, maks = 300) =>
  z.string({ error: `${nama} belum diisi.` }).trim().min(1, `${nama} belum diisi.`).max(maks, `${nama} terlalu panjang.`);
export const opsional = (maks = 300) =>
  z.string().trim().max(maks, "Isian terlalu panjang.").nullish().transform((s) => s || null);
/** Nomor PKSI disimpan dalam huruf besar tanpa spasi ganda, supaya nomor yang sama selalu bertaut. */
export const rapiNomor = (s: string) => s.trim().replace(/\s+/g, " ").toUpperCase();
export const nomorPksiOpsional = opsional(100).transform((s) => s && rapiNomor(s));
export const tanggal = (nama: string) =>
  z.string({ error: `${nama} belum diisi.` }).min(1, `${nama} belum diisi.`).refine(tanggalSah, `${nama} tidak dikenali. Pilih tanggal dari kalender.`);
export const tanggalOpsional = (nama: string) =>
  z.string().nullish().transform((s) => s || null).refine((s) => s === null || tanggalSah(s), `${nama} tidak dikenali.`);
export const posTarif = z
  .string({ error: "Pos tarif belum diisi." }).transform(digitPos).refine((s) => s.length === 8, "Pos tarif harus 8 digit.");

/** Disposisi yang disalin dari Nadine. Pelaksananya boleh kosong bila berkas baru sampai di seksi. */
export const skemaDisposisi = z.object({ tanggal_disposisi: tanggal("Tanggal disposisi"), pelaksana_id: z.uuid("Pelaksana tidak dikenali.").nullish(), tanggal_pelaksana: tanggalOpsional("Tanggal sampai di pelaksana") });
export type IsianDisposisi = z.output<typeof skemaDisposisi>;

export const skemaPermohonan = z
  .object({
    id_nadine: z.string({ error: "ID Nadine belum diisi." }).trim().regex(/^\d{4,20}$/, "ID Nadine harus berupa angka, 4 sampai 20 digit."),
    jenis: z.enum(["baru", "peninjauan"]).default("baru"),
    nomor_pksi_asal: nomorPksiOpsional,
    nomor_surat: opsional(100),
    tanggal_surat: tanggalOpsional("Tanggal permohonan"),
    perusahaan: wajib("Nama perusahaan"),
    alamat: opsional(500),
    telepon: opsional(100),
    email: z.string().trim().nullish().transform((s) => s || null).refine((s) => !s || z.email().safeParse(s).success, "Alamat email pemohon tidak lengkap."),
    npwp: z.string().nullish().transform((s) => s?.replace(/\D/g, "") || null).refine((s) => !s || [15, 16].includes(s.length), "NPWP harus 15 atau 16 digit."),
    nomor_identitas: opsional(100),
    nama_barang: wajib("Uraian barang", 500),
    merek: opsional(),
    data_pendukung: opsional(1000),
    ada_contoh: z.boolean().default(false),
    contoh_diminta: z.boolean().default(false),
    pelabuhan: opsional(),
    uraian: opsional(5000),
    pos_pendapat: z.string().nullish().transform((s) => (s ? digitPos(s) : null) || null).refine((s) => !s || (s.length >= 4 && s.length <= 8), "Pendapat pos tarif harus 4 sampai 8 digit."),
    sedang_pib: z.boolean().default(false),
    sedang_keberatan: z.boolean().default(false),
    tanggal_diterima: tanggal("Tanggal diterima"),
    tanggal_lengkap: tanggalOpsional("Tanggal lengkap"),
    seksi: opsional(100),
    seksi_semula: z.string().max(100).optional(),
    disposisi: skemaDisposisi.nullish(),
  })
  .superRefine((d, c) => {
    if (d.jenis === "peninjauan" && !d.nomor_pksi_asal)
      c.addIssue({ code: "custom", path: ["nomor_pksi_asal"], message: "Nomor PKSI yang ditinjau belum diisi." });
    if (d.tanggal_lengkap && d.tanggal_lengkap < d.tanggal_diterima)
      c.addIssue({ code: "custom", path: ["tanggal_lengkap"], message: "Tanggal lengkap tidak boleh sebelum tanggal diterima." });
    if (d.tanggal_surat && d.tanggal_surat > d.tanggal_diterima)
      c.addIssue({ code: "custom", path: ["tanggal_surat"], message: "Tanggal permohonan tidak boleh setelah tanggal diterima." });
  });
export type IsianPermohonan = z.output<typeof skemaPermohonan>;

export const STATUS_PILIHAN = [
  "terdaftar", "dalam_disposisi", "diterima_pelaksana", "pemeriksaan_awal", "permintaan_data", "uji_lab",
  "hasil_lab", "penyusunan_kajian", "reviu", "persetujuan_direktur", "terbit", "ditolak",
] as const;

export const skemaStatus = z.object({
  dari: z.enum(STATUS_PILIHAN),
  ke: z.enum(STATUS_PILIHAN),
  tanggal: tanggal("Tanggal"),
  catatan: opsional(2000),
  nomor: opsional(100),
  nomor_ceisa: opsional(100),
  pos_tetap: opsional(20),
  alasan: opsional(2000),
});
export type IsianStatus = z.output<typeof skemaStatus>;
