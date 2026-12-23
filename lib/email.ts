import nodemailer, { type Transporter } from "nodemailer";

let pengirim: Transporter | undefined;

export async function kirimEmail(ke: string, subjek: string, teks: string) {
  pengirim ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT ?? 25),
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 30_000,
  });
  const s = globalThis as { harmoniEmailGagal?: number };
  s.harmoniEmailGagal ??= 0;
  await pengirim.sendMail({
    from: process.env.EMAIL_PENGIRIM, to: ke, subject: subjek,
    text: `${teks}\n\n--\nHARMONI, Himpunan Arsip dan Monitoring Klasifikasi\n${process.env.APP_URL}`,
  }).then(() => { s.harmoniEmailGagal = 0; }, (e: unknown) => { s.harmoniEmailGagal = Date.now(); throw e; });
}
/** Waktu kegagalan terakhir, atau nol bila pengiriman terakhir berhasil. */
export const emailGagalPada = () => (globalThis as { harmoniEmailGagal?: number }).harmoniEmailGagal ?? 0;
