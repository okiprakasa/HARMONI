import { db } from "./db";
import { Galat } from "./galat";
import { hashKode, kodeOtp, samaHash, tokenAcak } from "./kripto";
import { bolehMencoba } from "./batas-laju";
import { ambilPengaturan } from "./pengaturan";
import { kirimEmail } from "./email";
import type { pengguna } from "@/lib/generated/prisma/client";

/** Cara membuktikan identitas. Ganti isi adaptor ini bila nanti memakai SSO. */
export interface AdaptorMasuk {
  mulai(email: string, ip: string): Promise<void>;
  selesaikan(email: string, bukti: string): Promise<pengguna>;
}

export const rapikan = (e: string) => e.trim().toLowerCase();
const GAGAL = "Kode salah atau sudah kedaluwarsa. Periksa email terbaru, atau minta kode baru.";

type Guna = "masuk" | "daftar";
const KALIMAT: Record<Guna, [string, string]> = {
  masuk: ["Kode masuk HARMONI", "Kode masuk Anda"], daftar: ["Kode pendaftaran HARMONI", "Kode pendaftaran Anda"],
};

export async function batasiKode(email: string, ip: string) {
  const boleh = (await bolehMencoba(`otp-ip:${ip}`, 30, 15)) && (await bolehMencoba(`otp:${email}`, 5, 15));
  if (!boleh) throw new Galat("Terlalu banyak permintaan kode. Coba lagi dalam 15 menit.", 429);
}

/** Kode lama untuk guna yang sama langsung tidak berlaku. */
export async function kirimKode(guna: Guna, email: string) {
  const { otp_menit } = await ambilPengaturan("masuk");
  const kode = kodeOtp();
  await db.$transaction([
    db.otp.updateMany({ where: { email, guna, dipakai: null }, data: { dipakai: new Date() } }),
    db.otp.create({ data: { email, guna, kode_hash: hashKode(`otp-${guna}`, email + kode), kedaluwarsa: new Date(Date.now() + otp_menit * 60_000) } }),
  ]);
  const [judul, sebutan] = KALIMAT[guna];
  // Tidak ditunggu, supaya lama jawaban tidak membocorkan apakah email terdaftar.
  void kirimEmail(email, judul, `${sebutan}: ${kode}\n\nKode berlaku ${otp_menit} menit. Jangan berikan kode ini kepada siapa pun.\nBila Anda tidak meminta kode ini, abaikan email ini.`)
    .catch((e: unknown) => console.error("Kode gagal dikirim:", e instanceof Error ? e.message : e));
}

/** Kode hanya bisa dipakai sekali, dan hanya untuk gunanya. */
export async function pakaiKode(guna: Guna, email: string, bukti: string) {
  const { otp_percobaan } = await ambilPengaturan("masuk");
  const otp = await db.otp.findFirst({ where: { email, guna, dipakai: null, kedaluwarsa: { gt: new Date() } }, orderBy: { dibuat_pada: "desc" } });
  if (!otp) throw new Galat(GAGAL, 401);
  // Percobaan dinaikkan lebih dulu dan bersyarat, supaya tebakan serentak tetap terhitung.
  const { count } = await db.otp.updateMany({ where: { id: otp.id, dipakai: null, percobaan: { lt: otp_percobaan } }, data: { percobaan: { increment: 1 } } });
  if (!count || !samaHash(otp.kode_hash, hashKode(`otp-${guna}`, email + bukti.replace(/\D/g, "")))) throw new Galat(GAGAL, 401);
  const pakai = await db.otp.updateMany({ where: { id: otp.id, dipakai: null }, data: { dipakai: new Date() } });
  if (!pakai.count) throw new Galat(GAGAL, 401);
}

export const domainPegawai = async (email: string) => (await ambilPengaturan("masuk")).domain_pegawai.includes(email.split("@")[1] ?? "");

export const masukOtp: AdaptorMasuk = {
  // Jawaban ke layar selalu sama, sehingga orang luar tidak bisa menebak email yang terdaftar.
  async mulai(email, ip) {
    email = rapikan(email);
    await batasiKode(email, ip);
    const [p, pegawai] = await Promise.all([db.pengguna.findUnique({ where: { email } }), domainPegawai(email)]);
    // Pegawai wajib memakai email dinas. Importir memakai email yang sudah disetujui TU.
    if (p?.aktif && (pegawai || p.peran === "importir")) await kirimKode("masuk", email);
  },
  async selesaikan(email, bukti) {
    email = rapikan(email);
    await pakaiKode("masuk", email, bukti);
    const p = await db.pengguna.findUnique({ where: { email } });
    if (!p?.aktif) throw new Galat(GAGAL, 401);
    return p;
  },
};

export async function buatSesi(pengguna_id: string) {
  const { sesi_jam } = await ambilPengaturan("masuk");
  const token = tokenAcak();
  const kedaluwarsa = new Date(Date.now() + sesi_jam * 3_600_000);
  await db.sesi.create({ data: { pengguna_id, token_hash: hashKode("sesi", token), kedaluwarsa } });
  return { token, kedaluwarsa };
}
