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

const rapikan = (e: string) => e.trim().toLowerCase();
const GAGAL = "Kode salah atau sudah kedaluwarsa. Periksa email terbaru, atau minta kode baru.";

export const masukOtp: AdaptorMasuk = {
  // Jawaban ke layar selalu sama, sehingga orang luar tidak bisa menebak email yang terdaftar.
  async mulai(email, ip) {
    email = rapikan(email);
    const atur = await ambilPengaturan("masuk");
    const boleh = (await bolehMencoba(`otp-ip:${ip}`, 30, 15)) && (await bolehMencoba(`otp:${email}`, 5, 15));
    if (!boleh) throw new Galat("Terlalu banyak permintaan kode. Coba lagi dalam 15 menit.", 429);
    if (!atur.domain_pegawai.includes(email.split("@")[1] ?? "")) return;
    const p = await db.pengguna.findUnique({ where: { email } });
    if (!p?.aktif) return;
    const kode = kodeOtp();
    await db.$transaction([
      db.otp.updateMany({ where: { email, dipakai: null }, data: { dipakai: new Date() } }),
      db.otp.create({ data: { email, kode_hash: hashKode("otp", email + kode), kedaluwarsa: new Date(Date.now() + atur.otp_menit * 60_000) } }),
    ]);
    // Tidak ditunggu, supaya lama jawaban tidak membocorkan apakah email terdaftar.
    void kirimEmail(email, "Kode masuk HARMONI", `Kode masuk Anda: ${kode}\n\nKode berlaku ${atur.otp_menit} menit. Jangan berikan kode ini kepada siapa pun.\nBila Anda tidak meminta kode ini, abaikan email ini.`)
      .catch((e: unknown) => console.error("Kode masuk gagal dikirim:", e instanceof Error ? e.message : e));
  },
  async selesaikan(email, bukti) {
    email = rapikan(email);
    const atur = await ambilPengaturan("masuk");
    const otp = await db.otp.findFirst({ where: { email, dipakai: null, kedaluwarsa: { gt: new Date() } }, orderBy: { dibuat_pada: "desc" } });
    if (!otp) throw new Galat(GAGAL, 401);
    // Percobaan dinaikkan lebih dulu dan bersyarat, supaya tebakan serentak tetap terhitung.
    const { count } = await db.otp.updateMany({
      where: { id: otp.id, dipakai: null, percobaan: { lt: atur.otp_percobaan } }, data: { percobaan: { increment: 1 } },
    });
    if (!count || !samaHash(otp.kode_hash, hashKode("otp", email + bukti.replace(/\D/g, "")))) throw new Galat(GAGAL, 401);
    const pakai = await db.otp.updateMany({ where: { id: otp.id, dipakai: null }, data: { dipakai: new Date() } });
    const p = await db.pengguna.findUnique({ where: { email } });
    if (!pakai.count || !p?.aktif) throw new Galat(GAGAL, 401);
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
