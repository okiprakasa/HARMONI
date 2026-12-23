import { db, type Koneksi } from "./db";
import { kodeGalat } from "./galat";
import { enkripsi } from "./kripto";
import { ambilPengaturan } from "./pengaturan";

type Baru = {
  kanal: "push" | "email" | "telegram"; pengguna_id?: string; email?: string; permohonan_id?: string; riwayat_id?: string;
  judul: string; isi: string; tautan?: string; kunci_unik?: string; tunda?: number;
};

async function antre(k: Koneksi, n: Baru) {
  const { tunda, isi, ...data } = n;
  await k.notifikasi.createMany({
    data: [{ ...data, isi: enkripsi(isi), kirim_setelah: new Date(Date.now() + (tunda ?? 0) * 1000) }],
    skipDuplicates: true,
  });
}

// Isi selalu berupa kalimat umum, karena pesan melewati layanan pihak ketiga (spesifikasi bagian 9).

type Pesan = { judul: string; isi: string; permohonan_id?: string; riwayat_id?: string; tautan?: string; kunci_unik?: string; tunda?: number };
/** Telegram hanya dipakai untuk perubahan status, bila salurannya dinyalakan dan orangnya sudah menghubungkan diri. */
export async function kabariPegawai(k: Koneksi, pengguna_id: string, { telegram, ...a }: Pesan & { telegram?: boolean }) {
  const atur = await ambilPengaturan("notifikasi", k);
  const n = { pengguna_id, tautan: a.permohonan_id ? `/permohonan/${a.permohonan_id}` : "/", ...a };
  if (atur.push) await antre(k, { kanal: "push", ...n });
  if (telegram && atur.telegram && (await k.telegram.count({ where: { pengguna_id, chat_id: { not: null } } })))
    await antre(k, { kanal: "telegram", ...n, kunci_unik: a.kunci_unik && `${a.kunci_unik}:telegram` });
}

const kalimatPemohon = (id_nadine: string, tahap: string) =>
  tahap === "menunggu_data"
    ? `Ada permintaan data tambahan pada permohonan ${id_nadine}. Rinciannya tercantum dalam surat resmi. Buka HARMONI untuk melihat batas penyampaiannya.`
    : `Ada perubahan status pada permohonan ${id_nadine}. Buka HARMONI untuk melihatnya.`;

export async function kabariImportir(k: Koneksi, p: { id: string; id_nadine: string }, perusahaan_id: string, riwayat_id: string, tahap: string) {
  const { tunda_detik } = await ambilPengaturan("notifikasi", k);
  for (const u of await k.pengguna.findMany({ where: { peran: "importir", aktif: true, perusahaan_id }, select: { id: true } }))
    await kabariPegawai(k, u.id, { judul: "Perubahan status", isi: kalimatPemohon(p.id_nadine, tahap), permohonan_id: p.id, tautan: `/saya/${p.id}`, riwayat_id, tunda: tunda_detik, telegram: true });
}

/** Pengingat untuk akun importir sebelum batas penyampaian data. */
export async function ingatkanImportir(k: Koneksi, p: { id: string; id_nadine: string }, perusahaan_id: string, batas: string) {
  for (const u of await k.pengguna.findMany({ where: { peran: "importir", aktif: true, perusahaan_id }, select: { id: true } }))
    await kabariPegawai(k, u.id, { judul: "Batas penyampaian data", isi: `Batas penyampaian data pada permohonan ${p.id_nadine} sudah dekat. Buka HARMONI untuk melihatnya.`, permohonan_id: p.id, tautan: `/saya/${p.id}`, kunci_unik: `ingat-data:${batas}:${p.id}:${u.id}` });
}

/** Email umum yang tidak terkait permohonan. */
export async function kirimSurat(k: Koneksi, email: string, judul: string, isi: string) {
  if ((await ambilPengaturan("notifikasi", k)).email) await antre(k, { kanal: "email", email, judul, isi });
}

export async function kirimKodeVerifikasi(k: Koneksi, p: { id: string; id_nadine: string }, email: string, kode: string) {
  if (!(await ambilPengaturan("notifikasi", k)).email) return;
  await antre(k, {
    kanal: "email", email, permohonan_id: p.id, judul: `Kode verifikasi permohonan ${p.id_nadine}`,
    isi: `Kode untuk melacak permohonan ${p.id_nadine}. Kode sebelumnya, bila ada, sudah tidak berlaku.\nNomor lacak: ${p.id_nadine}\nKode verifikasi: ${kode}\n\nMasukkan nomor lacak dan kode verifikasi di ${process.env.APP_URL} untuk melihat status permohonan. Simpan kode ini dan jangan berikan kepada pihak lain.`,
  });
}

export async function kabariPemohon(
  k: Koneksi, p: { id: string; id_nadine: string }, email: string, riwayat_id: string, tahap: string,
) {
  const atur = await ambilPengaturan("notifikasi", k);
  if (!atur.email) return;
  await antre(k, {
    kanal: "email", email, permohonan_id: p.id, riwayat_id, judul: `Perubahan status permohonan ${p.id_nadine}`, isi: kalimatPemohon(p.id_nadine, tahap),
    // Ditunda sebentar supaya status yang salah pilih masih bisa diurungkan tanpa membingungkan pemohon.
    tunda: atur.tunda_detik,
  });
}

/** Membangunkan antrean setelah transaksi selesai. Bila gagal, sapuan tiap menit tetap mengirimnya. */
export async function bangunkanAntrean() {
  const boss = (globalThis as { harmoniBoss?: import("pg-boss").PgBoss }).harmoniBoss;
  if (!boss) return;
  try {
    const siap = await db.notifikasi.findMany({ where: { status: "antre", percobaan: 0 }, select: { id: true, kirim_setelah: true }, take: 100 });
    for (const n of siap) await boss.send("kirim", { id: n.id }, { startAfter: n.kirim_setelah, singletonKey: n.id });
  } catch (e) {
    console.error("Antrean belum bisa dibangunkan:", kodeGalat(e));
  }
}
