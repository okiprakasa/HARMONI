import nodemailer, { type Transporter } from "nodemailer";
import { bolehMencoba } from "./batas-laju";

let pengirim: Transporter | undefined;

/** Bila memakai akun, sambungannya wajib terenkripsi. Tanpa ini, orang di jaringan bisa memaksa sandi dan kode masuk terkirim terbuka. */
export const pilihanSmtp = (env: Record<string, string | undefined> = process.env) => ({
  host: env.SMTP_HOST, port: Number(env.SMTP_PORT ?? 25), requireTLS: Boolean(env.SMTP_USER),
  auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 30_000,
});

export async function kirimEmail(ke: string, subjek: string, teks: string) {
  pengirim ??= nodemailer.createTransport(pilihanSmtp());
  const s = globalThis as { harmoniEmailGagal?: number };
  s.harmoniEmailGagal ??= 0;
  await pengirim.sendMail({
    from: process.env.EMAIL_PENGIRIM, to: ke, subject: subjek,
    text: `${teks}\n\n--\nHARMONI, Himpunan Arsip dan Monitoring Klasifikasi\n${process.env.APP_URL}`,
  }).then(() => { s.harmoniEmailGagal = 0; }, (e: unknown) => { s.harmoniEmailGagal = Date.now(); throw e; });
}
/** Gmail tujuan salinan, atau null. Kode milik orang sungguhan yang mencoba memakai emailnya sendiri tidak pernah disalin. */
export function gmailUji(untuk: string, env: Record<string, string | undefined> = process.env) {
  const user = env.KODE_UJI_GMAIL?.trim().toLowerCase(), pass = env.KODE_UJI_SANDI?.replace(/\s/g, "");
  if (!env.MODE_PROTOTIPE || !user || !pass) return null;
  return untuk === user || /@(contoh\.go\.id|([a-z0-9-]+\.)*contoh)$/.test(untuk) ? { user, pass } : null;
}
let gmail: Transporter | undefined;
/**
 * Khusus prototipe: akun contoh memakai alamat fiktif, jadi salinan kodenya dikirim ke satu Gmail pengembang.
 * Pesan aslinya tetap masuk kotak email uji. Server resmi tidak pernah sampai ke sini.
 */
export async function salinKeGmail(untuk: string, subjek: string, teks: string) {
  const auth = gmailUji(untuk);
  if (!auth) return;
  // Alamat uji coba bisa dibuka siapa saja, jadi permintaan orang iseng tidak boleh membanjiri kotak suratnya.
  if (!(await bolehMencoba("salin-gmail", 30, 15))) return;
  gmail ??= nodemailer.createTransport({ service: "gmail", auth, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 30_000 });
  await gmail.sendMail({ from: { name: "HARMONI", address: auth.user }, to: auth.user, subject: `${subjek} untuk ${untuk}`, text: teks });
}
/** Waktu kegagalan terakhir, atau nol bila pengiriman terakhir berhasil. */
export const emailGagalPada = () => (globalThis as { harmoniEmailGagal?: number }).harmoniEmailGagal ?? 0;
