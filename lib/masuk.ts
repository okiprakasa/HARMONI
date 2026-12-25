import { cookies } from "next/headers";
import { db } from "./db";
import { catatAudit, SISTEM } from "./audit";
import { hashKode, kodeOtp, samaHash, tokenAcak } from "./kripto";
import { alamatIp, bolehMencoba, catatGagal, terlaluBanyakGagal } from "./batas-laju";
import { ambilPengaturan } from "./pengaturan";
import { kirimEmail, salinKeGmail } from "./email";
import { Galat, kodeGalat } from "./galat";
import { catatTebakan, denganJatah, pakaiAuthenticator, rapikanBukti } from "./layanan/authenticator";
import { BERANDA, NAMA_COOKIE } from "./sesi";
import type { pengguna } from "@/lib/generated/prisma/client";

/** Peramban yang meminta kode. Kode hanya bisa dipakai di peramban yang sama, sehingga orang lain tidak bisa menghabiskan percobaannya. */
export type Peminta = { ip: string; kue: string; kenal?: string };
const KUE = "harmoni_minta", KENAL = "harmoni_kenal";
export async function peminta(req: Request): Promise<Peminta> {
  const wadah = await cookies();
  let kue = wadah.get(KUE)?.value;
  if (!kue) {
    kue = tokenAcak();
    wadah.set(KUE, kue, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 3600, secure: aman() });
  }
  return { ip: alamatIp(req.headers), kue, kenal: wadah.get(KENAL)?.value };
}
/** Peramban yang pernah masuk ke akun ini punya jatah sendiri, sehingga orang lain tidak bisa mengunci pemiliknya dari luar. */
const dikenal = (email: string, dari: Peminta) => Boolean(dari.kenal && samaHash(dari.kenal, hashKode("kenal", email)));
export async function ingatPeramban(email: string) {
  (await cookies()).set(KENAL, hashKode("kenal", rapikan(email)), { httpOnly: true, sameSite: "lax", path: "/api/masuk", maxAge: 180 * 86_400, secure: aman() });
}
export const aman = () => Boolean(process.env.APP_URL?.startsWith("https:"));

/** Cara membuktikan identitas. Ganti isi adaptor ini bila nanti memakai SSO. */
export interface AdaptorMasuk {
  mulai(email: string, dari: Peminta): Promise<void>;
  selesaikan(email: string, bukti: string, dari: Peminta): Promise<pengguna>;
}

export const rapikan = (e: string) => e.trim().toLowerCase();
const GAGAL = "Kode salah atau sudah kedaluwarsa. Periksa email terbaru, atau minta kode baru.";

type Guna = "masuk" | "daftar";
const KALIMAT: Record<Guna, [string, string]> = {
  masuk: ["Kode masuk HARMONI", "Kode masuk Anda"], daftar: ["Kode pendaftaran HARMONI", "Kode pendaftaran Anda"],
};

/** Satu kantor bisa tampak sebagai satu alamat IP, jadi batas per IP longgar dan batas per email dari IP itu ketat. */
export async function batasiKode(email: string, dari: Peminta) {
  const { ip } = dari, kenal = dikenal(email, dari);
  const boleh = (await bolehMencoba(`otp-ip:${ip}`, 200, 15)) && (await bolehMencoba(`otp:${email}:${ip}`, 5, 15)) && (await bolehMencoba(kenal ? `otp-kenal:${email}` : `otp:${email}`, 20, 15));
  if (!boleh) throw new Galat("Terlalu banyak permintaan kode. Coba lagi dalam 15 menit.", 429);
}

/** Gangguan singkat pada server email dicoba lagi selama kodenya masih berguna. */
async function kirimKodeEmail(email: string, judul: string, teks: string) {
  for (const jeda of [5_000, 20_000, 0]) {
    try { return await kirimEmail(email, judul, teks); } catch (e) { if (!jeda) throw e; await new Promise((s) => setTimeout(s, jeda)); }
  }
}

/** Kode lama untuk guna yang sama langsung tidak berlaku. */
export async function kirimKode(guna: Guna, email: string, dari: Peminta) {
  const { otp_menit } = await ambilPengaturan("masuk");
  const kode = kodeOtp(), peminta = hashKode("peminta", dari.kue);
  await db.$transaction([
    db.otp.updateMany({ where: { email, guna, peminta, dipakai: null }, data: { dipakai: new Date() } }),
    db.otp.create({ data: { email, guna, peminta, kode_hash: hashKode(`otp-${guna}`, email + kode), kedaluwarsa: new Date(Date.now() + otp_menit * 60_000) } }),
  ]);
  const [judul, sebutan] = KALIMAT[guna];
  const teks = `${sebutan}: ${kode}\n\nKode berlaku ${otp_menit} menit. Jangan berikan kode ini kepada siapa pun.\nBila Anda tidak meminta kode ini, abaikan email ini.`;
  // Tidak ditunggu, supaya lama jawaban tidak membocorkan apakah email terdaftar.
  void salinKeGmail(email, judul, teks).catch((e: unknown) => console.error("Salinan kode ke Gmail gagal dikirim:", kodeGalat(e)));
  void kirimKodeEmail(email, judul, teks)
    .catch((e: unknown) => console.error("Kode gagal dikirim:", kodeGalat(e)));
}

/** Kode hanya bisa dipakai sekali, dan hanya untuk gunanya. */
export async function pakaiKode(guna: Guna, email: string, bukti: string, dari: Peminta) {
  if (!(await bolehMencoba(`tebak:${email}:${dari.ip}`, 15, 15)) || !(await bolehMencoba(`tebak-hari:${email}:${dari.ip}`, 60, 1440))) throw new Galat("Terlalu banyak percobaan. Coba lagi dalam 15 menit.", 429);
  const gagal = `tebak-gagal:${email}`, kenal = dikenal(email, dari);
  if (!kenal && (await terlaluBanyakGagal(gagal, 100, 1440))) throw new Galat("Terlalu banyak percobaan pada akun ini. Coba lagi besok, atau masuk dari perangkat yang biasa Anda pakai.", 429);
  const { otp_percobaan } = await ambilPengaturan("masuk");
  const otp = await db.otp.findFirst({ where: { email, guna, peminta: hashKode("peminta", dari.kue), dipakai: null, kedaluwarsa: { gt: new Date() } }, orderBy: { dibuat_pada: "desc" } });
  if (!otp) throw new Galat(GAGAL, 401);
  // Percobaan dinaikkan lebih dulu dan bersyarat, supaya tebakan serentak tetap terhitung.
  const { count } = await db.otp.updateMany({ where: { id: otp.id, dipakai: null, percobaan: { lt: otp_percobaan } }, data: { percobaan: { increment: 1 } } });
  if (!count || !samaHash(otp.kode_hash, hashKode(`otp-${guna}`, email + bukti.replace(/\D/g, "")))) {
    if (!kenal) await catatGagal(gagal);
    if (count && otp.percobaan + 1 >= otp_percobaan) await catatAudit(db, SISTEM, "Mengunci kode setelah beberapa kali salah", "masuk", null, null, { guna, email });
    throw new Galat(GAGAL, 401);
  }
  const pakai = await db.otp.updateMany({ where: { id: otp.id, dipakai: null }, data: { dipakai: new Date() } });
  if (!pakai.count) throw new Galat(GAGAL, 401);
}

export const domainPegawai = async (email: string) => (await ambilPengaturan("masuk")).domain_pegawai.includes(email.split("@")[1] ?? "");

export const masukOtp: AdaptorMasuk = {
  // Jawaban ke layar selalu sama, sehingga orang luar tidak bisa menebak email yang terdaftar.
  async mulai(email, dari) {
    email = rapikan(email);
    await batasiKode(email, dari);
    const [p, pegawai] = await Promise.all([db.pengguna.findUnique({ where: { email } }), domainPegawai(email)]);
    // Pegawai wajib memakai email dinas. Importir memakai email yang sudah disetujui TU.
    if (p?.aktif && (pegawai || p.peran === "importir")) await kirimKode("masuk", email, dari);
  },
  async selesaikan(email, bukti, dari) {
    email = rapikan(email);
    await pakaiKode("masuk", email, bukti, dari);
    const p = await db.pengguna.findUnique({ where: { email } });
    if (!p?.aktif) throw new Galat(GAGAL, 401);
    return p;
  },
};

/**
 * Kode email sudah benar, tetapi akunnya memakai authenticator. Peramban yang sama mendapat waktu dan jumlah percobaan terbatas untuk langkah kedua.
 * Belum ada sesi sampai langkah kedua selesai.
 */
export async function tungguAuthenticator(email: string, dari: Peminta) {
  const { otp_menit } = await ambilPengaturan("masuk"), peminta = hashKode("peminta", dari.kue), guna = "langkah2";
  await db.$transaction([
    db.otp.updateMany({ where: { email, guna, peminta, dipakai: null }, data: { dipakai: new Date() } }),
    db.otp.create({ data: { email, guna, peminta, kode_hash: "", kedaluwarsa: new Date(Date.now() + otp_menit * 60_000) } }),
  ]);
}

const HABIS = "Waktu atau percobaannya sudah habis. Minta kode email baru.";
export async function selesaikanAuthenticator(email: string, bukti: string, dari: Peminta) {
  email = rapikan(email);
  const rapi = rapikanBukti(bukti);
  const { otp_percobaan } = await ambilPengaturan("masuk");
  const tunggu = await db.otp.findFirst({ where: { email, guna: "langkah2", peminta: hashKode("peminta", dari.kue), dipakai: null, kedaluwarsa: { gt: new Date() } }, orderBy: { dibuat_pada: "desc" } });
  const p = tunggu && (await db.pengguna.findUnique({ where: { email } }));
  if (!tunggu || !p?.aktif) throw new Galat(HABIS, 401);
  // Percobaan dinaikkan lebih dulu. Yang sudah habis ditolak di sini, sehingga tidak ikut memotong jatah harian.
  const { count } = await db.otp.updateMany({ where: { id: tunggu.id, dipakai: null, percobaan: { lt: otp_percobaan } }, data: { percobaan: { increment: 1 } } });
  if (!count) throw new Galat(HABIS, 401);
  const cara = await denganJatah(dikenal(email, dari) ? "masuk-kenal" : "masuk", p.id, () => pakaiAuthenticator(p.id, rapi)).catch(async (e: unknown) => {
    const kini = await db.otp.findUnique({ where: { id: tunggu.id } });
    if (kini && !kini.dipakai && kini.percobaan >= otp_percobaan) {
      const { count: tutup } = await db.otp.updateMany({ where: { id: tunggu.id, dipakai: null }, data: { dipakai: new Date() } });
      if (tutup) await catatTebakan(p);
    }
    throw e;
  });
  const pakai = await db.otp.updateMany({ where: { id: tunggu.id, dipakai: null }, data: { dipakai: new Date() } });
  if (!pakai.count) throw new Galat(HABIS, 401);
  return { p, cara };
}

/** Sesi baru untuk orang yang semua langkahnya sudah terbukti. */
export async function bukaSesi(p: pengguna, cara: "email" | "authenticator" | "cadangan") {
  const s = await buatSesi(p.id);
  (await cookies()).set(NAMA_COOKIE, s.token, { httpOnly: true, sameSite: "lax", path: "/", expires: s.kedaluwarsa, secure: aman() });
  await ingatPeramban(p.email);
  await catatAudit(db, p, "Masuk", "pengguna", p.id, null, { cara });
  return { ke: BERANDA[p.peran] };
}

export async function buatSesi(pengguna_id: string) {
  const { sesi_jam } = await ambilPengaturan("masuk");
  const token = tokenAcak();
  const kedaluwarsa = new Date(Date.now() + sesi_jam * 3_600_000);
  await db.sesi.create({ data: { pengguna_id, token_hash: hashKode("sesi", token), kedaluwarsa } });
  return { token, kedaluwarsa };
}
