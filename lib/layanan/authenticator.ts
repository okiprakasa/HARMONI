import qrcode from "qrcode-generator";
import { catatAudit, SISTEM } from "@/lib/audit";
import { bolehMencoba, catatGagal, terlaluBanyakGagal } from "@/lib/batas-laju";
import { db, type Koneksi } from "@/lib/db";
import { kirimEmail } from "@/lib/email";
import { Galat, kodeGalat } from "@/lib/galat";
import { dekripsi, enkripsi, hashKode, kodeVerifikasi, rapikanKode } from "@/lib/kripto";
import type { PenggunaSesi } from "@/lib/sesi";
import { alamatTotp, cocokTotp, rahasiaBaru } from "@/lib/totp";
import { putusPerangkat } from "./pengguna";
import { transaksi } from "./permohonan";

const SALAH = "Kode authenticator salah atau sudah dipakai. Tunggu kode berikutnya muncul, lalu coba lagi.";
const SALAH_CADANGAN = "Kode cadangan salah atau sudah dipakai. Periksa lagi, atau pakai kode cadangan yang lain.";
const BANYAK_CADANGAN = 8;
const hashCadangan = (pengguna_id: string, kode: string) => hashKode("cadangan", pengguna_id + rapikanKode(kode));

export const authenticatorAktif = async (pengguna_id: string, k: Koneksi = db) => k.authenticator.findFirst({ where: { pengguna_id, aktif_pada: { not: null } } });

/**
 * Jatah salah per hari. Tanpa ini, pemegang emailnya bisa menebak enam angka berulang kali dengan meminta kode email baru.
 * Hanya yang salah yang dihitung, dan tiap tempat punya jatah sendiri: orang asing tidak bisa menghabiskan jatah perangkat pemiliknya.
 */
export async function denganJatah<T>(tempat: "masuk" | "masuk-kenal" | "akun", pengguna_id: string, kerjakan: () => Promise<T>): Promise<T> {
  const kunci = `authenticator-${tempat}:${pengguna_id}`;
  if (await terlaluBanyakGagal(kunci, 30, 1440)) throw new Galat("Terlalu banyak percobaan kode authenticator. Coba lagi besok, masuk dari perangkat yang biasa Anda pakai, atau hubungi admin.", 429);
  try { return await kerjakan(); } catch (e) {
    if (e instanceof Galat && e.kolom === "kode") await catatGagal(kunci);
    throw e;
  }
}

/** Kode emailnya benar tetapi authenticator-nya salah terus: tanda paling jelas bahwa emailnya dipegang orang lain. */
export async function catatTebakan(p: { id: string; email: string }) {
  await catatAudit(db, SISTEM, "Menghentikan masuk setelah kode authenticator beberapa kali salah", "pengguna", p.id);
  if (await bolehMencoba(`kabar-tebakan:${p.id}`, 1, 1440)) kabari(p.email, "Seseorang memasukkan kode email yang benar, tetapi beberapa kali salah mengisi kode authenticator di akun HARMONI Anda.");
}

/** Kode yang belum lengkap ditolak lebih dulu, sehingga tidak dihitung sebagai percobaan. */
export function rapikanBukti(kode: string, cadangan = true): string {
  const rapi = rapikanKode(kode);
  if (/^\d{6}$/.test(rapi) || (cadangan && rapi.length === 12)) return rapi;
  throw new Galat(cadangan ? "Kode belum lengkap. Isi 6 angka dari aplikasi authenticator, atau 12 huruf dan angka kode cadangan." : "Kode belum lengkap. Isi 6 angka dari aplikasi authenticator.", 422, "kode");
}

/** Memakai satu kode authenticator atau satu kode cadangan. Keduanya hanya berlaku sekali, juga bila dikirim serentak. */
export async function pakaiAuthenticator(pengguna_id: string, rapi: string): Promise<"authenticator" | "cadangan"> {
  const a = await authenticatorAktif(pengguna_id);
  if (!a) throw new Galat("Authenticator tidak aktif di akun ini. Muat ulang halaman.", 409);
  const angka = /^\d{6}$/.test(rapi);
  if (angka) {
    const langkah = cocokTotp(dekripsi(a.rahasia), rapi);
    const { count } = langkah === null ? { count: 0 } : await db.authenticator.updateMany({ where: { pengguna_id, aktif_pada: { not: null }, langkah_terakhir: { lt: langkah } }, data: { langkah_terakhir: langkah } });
    if (count) return "authenticator";
  } else {
    const h = hashCadangan(pengguna_id, rapi);
    if (await db.$executeRaw`UPDATE authenticator SET cadangan = array_remove(cadangan, ${h}) WHERE pengguna_id = ${pengguna_id}::uuid AND aktif_pada IS NOT NULL AND ${h} = ANY(cadangan)`) return "cadangan";
  }
  throw new Galat(angka ? SALAH : SALAH_CADANGAN, 422, "kode");
}

/** Kunci baru yang belum berlaku. Baru aktif setelah HP-nya terbukti menghasilkan kode yang benar. */
export async function mulaiPasang(p: PenggunaSesi) {
  const rahasia = rahasiaBaru(), sandi = enkripsi(rahasia);
  await transaksi(async (k) => {
    const lama = await k.authenticator.findUnique({ where: { pengguna_id: p.id } });
    if (lama?.aktif_pada) throw new Galat("Authenticator sudah terpasang di akun ini. Muat ulang halaman.", 409);
    await k.authenticator.deleteMany({ where: { pengguna_id: p.id, aktif_pada: null } });
    await k.authenticator.create({ data: { pengguna_id: p.id, rahasia: sandi } });
  });
  const alamat = alamatTotp(rahasia, p.email);
  return { rahasia, alamat, qr: gambarQr(alamat) };
}

/** Kode QR sebagai satu garis SVG, dibuat di server sendiri. */
export function gambarQr(teks: string) {
  const q = qrcode(0, "M");
  q.addData(teks);
  q.make();
  const sisi = q.getModuleCount();
  let garis = "";
  for (let y = 0; y < sisi; y++) for (let x = 0; x < sisi; x++) if (q.isDark(y, x)) garis += `M${x} ${y}h1v1h-1z`;
  return { sisi, garis };
}

export async function aktifkan(p: PenggunaSesi, kode: string) {
  const a = await db.authenticator.findUnique({ where: { pengguna_id: p.id } });
  if (!a || a.aktif_pada) throw new Galat("Pemasangan ini sudah tidak berlaku. Muat ulang halaman, lalu mulai lagi.", 409);
  const rapi = rapikanBukti(kode, false);
  const langkah = await denganJatah("akun", p.id, async () => {
    const l = cocokTotp(dekripsi(a.rahasia), rapi);
    if (l === null) throw new Galat("Kode belum cocok. Pastikan jam HP diatur otomatis, lalu isi kode yang sedang tampil.", 422, "kode");
    return l;
  });
  const kode_cadangan = Array.from({ length: BANYAK_CADANGAN }, () => `${kodeVerifikasi()}-${kodeVerifikasi()}`);
  await transaksi(async (k) => {
    // Kuncinya ikut dicocokkan, supaya pemasangan yang diulang di tab lain tidak mengaktifkan kunci yang keliru.
    const { count } = await k.authenticator.updateMany({ where: { pengguna_id: p.id, aktif_pada: null, rahasia: a.rahasia }, data: { aktif_pada: new Date(), langkah_terakhir: langkah, cadangan: kode_cadangan.map((x) => hashCadangan(p.id, x)) } });
    if (!count) throw new Galat("Pemasangan ini sudah tidak berlaku. Muat ulang halaman, lalu mulai lagi.", 409);
    await catatAudit(k, p, "Memasang authenticator", "pengguna", p.id);
  });
  kabari(p.email, "Authenticator dipasang di akun HARMONI Anda.");
  return { kode_cadangan };
}

export async function matikan(p: PenggunaSesi, kode: string) {
  const rapi = rapikanBukti(kode);
  await denganJatah("akun", p.id, () => pakaiAuthenticator(p.id, rapi));
  await transaksi(async (k) => {
    await k.authenticator.deleteMany({ where: { pengguna_id: p.id } });
    await catatAudit(k, p, "Mematikan authenticator", "pengguna", p.id);
  });
  kabari(p.email, "Authenticator dimatikan di akun HARMONI Anda.");
}

/** Untuk orang yang kehilangan HP dan kode cadangannya. Admin mengurus pegawai, TU mengurus importir. */
export async function lepaskan(p: PenggunaSesi, id: string) {
  const email = await transaksi(async (k) => {
    const u = /^[0-9a-f-]{36}$/.test(id) ? await k.pengguna.findFirst({ where: { id, peran: p.peran === "admin" ? { not: "importir" } : "importir" } }) : null;
    if (!u) throw new Galat("Pengguna tidak ditemukan.", 404);
    if (u.id === p.id) throw new Galat("Authenticator milik sendiri dimatikan di halaman Akun, dengan kodenya.", 422);
    const { count } = await k.authenticator.deleteMany({ where: { pengguna_id: id } });
    if (!count) throw new Galat("Akun ini tidak memakai authenticator. Muat ulang halaman.", 409);
    await putusPerangkat(k, id);
    await catatAudit(k, p, "Melepas authenticator pengguna", "pengguna", id);
    return u.email;
  });
  kabari(email, "Authenticator di akun HARMONI Anda dilepas oleh petugas, dan semua perangkat sudah keluar.");
}

/** Pemilik akun tahu bila ini bukan perbuatannya. */
function kabari(email: string, kalimat: string) {
  void kirimEmail(email, "Keamanan akun HARMONI", `${kalimat}\nBila bukan Anda yang melakukan atau memintanya, segera hubungi admin.`).catch((e: unknown) => console.error("Kabar keamanan gagal dikirim:", kodeGalat(e)));
}
