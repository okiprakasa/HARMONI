import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db, type Koneksi } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { batasiKode, domainPegawai, kirimKode, pakaiKode, type Peminta } from "@/lib/masuk";
import { kirimSurat } from "@/lib/notifikasi";
import type { PenggunaSesi } from "@/lib/sesi";
import { putusPerangkat } from "./pengguna";
import { SERTA, transaksi } from "./permohonan";
import { kabariSemua, semuaPeran } from "./penerima";
import { nomorBersih } from "./perusahaan";
import { wajib } from "./skema";

/** Nama tanpa bentuk badan usaha dan tanda baca, hanya untuk mengusulkan padanan kepada TU. */
const namaBersih = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\b(pt|cv|tbk|persero)\b/g, " ").replace(/\s+/g, " ").trim();

export const skemaDaftar = z.object({
  nama: wajib("Nama Anda", 200), email: z.string({ error: "Email belum diisi." }).trim().toLowerCase().max(200).pipe(z.email("Alamat email tidak lengkap.")),
  perusahaan: wajib("Nama perusahaan", 200),
  nomor_identitas: wajib("Nomor identitas kepabeanan", 50).refine((s) => nomorBersih(s).length >= 5, "Nomor identitas kepabeanan terlalu pendek."),
});
export type IsianDaftar = z.output<typeof skemaDaftar>;

export async function mulaiDaftar(d: IsianDaftar, dari: Peminta) {
  await batasiKode(d.email, dari.ip);
  if (await domainPegawai(d.email)) throw new Galat("Email dinas tidak dipakai untuk akun importir. Pegawai masuk dari halaman Masuk.", 422, "email");
  await kirimKode("daftar", d.email, dari);
}

/** Pengajuan baru sampai ke TU setelah pemohon membuktikan emailnya. */
export async function selesaikanDaftar(d: IsianDaftar, kode: string, dari: Peminta) {
  await pakaiKode("daftar", d.email, kode, dari);
  await transaksi(async (k) => {
    await k.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"daftar:" + d.email}))`;
    if (await k.pengguna.findUnique({ where: { email: d.email } })) throw new Galat("Email ini sudah punya akun. Buka halaman Masuk untuk memakainya.", 409);
    if (await k.pengajuan_akun.findFirst({ where: { email: d.email, status: "menunggu" } })) throw new Galat("Pengajuan Anda masih diperiksa. Hasilnya dikirim lewat email.", 409);
    const a = await k.pengajuan_akun.create({ data: d });
    await catatAudit(k, { id: null, nama: "Pendaftar" }, "Mengajukan akun importir", "pengajuan_akun", a.id);
    await kabariSemua(k, await semuaPeran(k, "tu"), { judul: "Pengajuan akun", isi: "Ada pengajuan akun importir yang perlu diperiksa. Buka HARMONI untuk melihatnya.", tautan: `/importir/${a.id}` });
  });
}

/** Data importir lama yang nomornya kosong dan namanya sama. Hanya usulan, TU yang memutuskan. */
export async function padananNama(k: Koneksi, nama: string) {
  // Kata terpanjang menyaring di basis data, lalu nama utuhnya dicocokkan di sini.
  const kata = namaBersih(nama).split(" ").sort((a, b) => b.length - a.length)[0];
  if (!kata) return [];
  const calon = await k.importir.findMany({
    where: { perusahaan_id: null, nama: { contains: kata, mode: "insensitive" }, OR: [{ nomor_identitas: null }, { nomor_identitas: "" }], permohonan: { some: { dibatalkan_pada: null } } },
    select: { id: true, nama: true, email: true, permohonan: { where: { dibatalkan_pada: null }, select: { id_nadine: true } } },
  });
  return calon.filter((x) => namaBersih(x.nama) === namaBersih(nama));
}

export async function padananNomor(k: Koneksi, nomor: string) {
  const id = await k.$queryRaw<{ id: string }[]>`SELECT id FROM importir WHERE regexp_replace(upper(nomor_identitas), '[^A-Z0-9]', '', 'g') = ${nomorBersih(nomor)} AND (perusahaan_id IS NULL)`;
  return k.importir.findMany({ where: { id: { in: id.map((x) => x.id) } }, select: { id: true, nama: true, email: true, permohonan: { where: { dibatalkan_pada: null }, select: { id_nadine: true } } } });
}

async function kunciPengajuan(k: Koneksi, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Galat("Pengajuan tidak ditemukan.", 404);
  await k.$queryRaw`SELECT id FROM pengajuan_akun WHERE id = ${id}::uuid FOR UPDATE`;
  const a = await k.pengajuan_akun.findUnique({ where: { id } });
  if (!a) throw new Galat("Pengajuan tidak ditemukan.", 404);
  if (a.status !== "menunggu") throw new Galat("Pengajuan ini sudah diputuskan.", 409);
  return a;
}

export const skemaSetuju = z.object({ cocok: z.literal(true, "Nyatakan bahwa nomor identitasnya sudah Anda cocokkan."), wakil: z.literal(true, "Nyatakan bahwa hubungan orang ini dengan perusahaannya sudah Anda buktikan."), importir_id: z.array(z.uuid()).max(200).default([]) });

export async function setujuiAkun(k: Koneksi, id: string, pilihan: string[], p: PenggunaSesi) {
  const a = await kunciPengajuan(k, id);
  if (await k.pengguna.findUnique({ where: { email: a.email } })) throw new Galat("Email ini sudah dipakai akun lain. Tolak pengajuannya dan minta email yang berbeda.", 409);
  const nomor_identitas = nomorBersih(a.nomor_identitas);
  const usaha = await k.perusahaan.upsert({ where: { nomor_identitas }, create: { nama: a.perusahaan, nomor_identitas }, update: {} });
  const usulan = (await padananNama(k, a.perusahaan)).map((x) => x.id).filter((x) => pilihan.includes(x));
  const nomor = (await padananNomor(k, nomor_identitas)).map((x) => x.id);
  await k.importir.updateMany({ where: { id: { in: [...usulan, ...nomor] }, perusahaan_id: null }, data: { perusahaan_id: usaha.id } });
  // Pengguna lama diberi tahu, supaya akun yang bukan wakil perusahaan cepat ketahuan.
  for (const x of await k.pengguna.findMany({ where: { perusahaan_id: usaha.id, aktif: true }, select: { email: true } }))
    await kirimSurat(k, x.email, "Akun baru untuk perusahaan Anda", "Ada akun HARMONI baru yang disetujui untuk perusahaan Anda. Bila Anda tidak mengenalinya, hubungi TU Direktorat Teknis Kepabeanan.");
  const u = await k.pengguna.create({ data: { nama: a.nama, email: a.email, peran: "importir", perusahaan_id: usaha.id } });
  await k.pengajuan_akun.update({ where: { id }, data: { status: "disetujui", diputus_oleh: p.id, diputus_pada: new Date() } });
  await catatAudit(k, p, "Menyetujui akun importir", "pengguna", u.id, null, { perusahaan: usaha.nama, data_ditautkan: usulan.length + nomor.length });
  await kirimSurat(k, a.email, "Akun HARMONI Anda sudah aktif", "Akun HARMONI Anda sudah aktif. Buka HARMONI, pilih Masuk, lalu gunakan email ini.");
}

export const ALASAN_TOLAK = {
  nomor: "Nomor identitas kepabeanan tidak cocok dengan nama perusahaan.",
  wakil: "Hubungan Anda dengan perusahaan belum bisa dipastikan.",
  ganda: "Perusahaan meminta akun dengan email yang berbeda.",
} as const;
export const skemaTolak = z.object({ alasan: z.enum(Object.keys(ALASAN_TOLAK) as [keyof typeof ALASAN_TOLAK], "Pilih alasan penolakan.") });

export async function tolakAkun(k: Koneksi, id: string, alasan: keyof typeof ALASAN_TOLAK, p: PenggunaSesi) {
  const a = await kunciPengajuan(k, id);
  await k.pengajuan_akun.update({ where: { id }, data: { status: "ditolak", alasan: ALASAN_TOLAK[alasan], diputus_oleh: p.id, diputus_pada: new Date() } });
  await catatAudit(k, p, "Menolak akun importir", "pengajuan_akun", id, null, { alasan: ALASAN_TOLAK[alasan] });
  await kirimSurat(k, a.email, "Pengajuan akun HARMONI belum disetujui", `Pengajuan akun Anda belum bisa disetujui. ${ALASAN_TOLAK[alasan]} Perbaiki datanya lalu ajukan lagi, atau tanyakan kepada petugas PTSP.`);
}

export async function ubahAkun(k: Koneksi, id: string, aktif: boolean, p: PenggunaSesi) {
  const u = /^[0-9a-f-]{36}$/.test(id) ? await k.pengguna.findFirst({ where: { id, peran: "importir" } }) : null;
  if (!u) throw new Galat("Akun importir tidak ditemukan.", 404);
  if (u.aktif === aktif) return;
  await k.pengguna.update({ where: { id }, data: { aktif } });
  if (!aktif) await putusPerangkat(k, id);
  await catatAudit(k, p, aktif ? "Mengaktifkan akun importir" : "Menonaktifkan akun importir", "pengguna", id, { aktif: u.aktif }, { aktif });
}

/** Saringan yang wajib dipakai di setiap pembacaan data untuk importir. */
export function milikPerusahaan(p: PenggunaSesi) {
  if (p.peran !== "importir" || !p.perusahaan_id) throw new Galat("Akun ini belum terhubung ke perusahaan.", 403);
  return { dibatalkan_pada: null, importir: { perusahaan_id: p.perusahaan_id } };
}
export const permohonanSaya = (p: PenggunaSesi) => db.permohonan.findMany({ where: milikPerusahaan(p), include: SERTA, orderBy: [{ tanggal_diterima: "desc" }, { id_nadine: "desc" }] });
export const satuPermohonanSaya = async (p: PenggunaSesi, id: string) => (/^[0-9a-f-]{36}$/.test(id) ? db.permohonan.findFirst({ where: { id, ...milikPerusahaan(p) }, include: SERTA }) : null);
/** Permintaan data yang masih menunggu pemohon. */
export const permintaanAktif = <T extends { tanggal_lengkap: Date | null }>(b: { status: string; permintaan_data: T[] }): T | undefined => (b.status === "permintaan_data" ? b.permintaan_data.findLast((d) => !d.tanggal_lengkap) : undefined);
