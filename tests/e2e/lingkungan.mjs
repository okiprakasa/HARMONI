import { randomBytes } from "node:crypto";
import path from "node:path";
import { generateVAPIDKeys } from "web-push";
// Setiap putaran memakai basis data baru. Nilainya diwariskan ke proses lain lewat lingkungan.
process.env.DATABASE_URL_UJI ??= `postgresql://harmoni:harmoni@localhost:5432/harmoni_uji_${Date.now()}`;
export const URL_UJI = process.env.DATABASE_URL_UJI;
// Kunci dibuat acak setiap putaran, sehingga tidak ada rahasia di repositori.
if (!process.env.VAPID_UJI) process.env.VAPID_UJI = JSON.stringify({ rahasia: randomBytes(32).toString("base64"), ...generateVAPIDKeys() });
const kunci = JSON.parse(process.env.VAPID_UJI);
export const lingkungan = {
  DATABASE_URL: URL_UJI, APP_URL: "http://localhost:3100", PORT: "3100", HOSTNAME: "127.0.0.1", NODE_ENV: "production",
  KUNCI_RAHASIA: kunci.rahasia, SMTP_HOST: "localhost", SMTP_PORT: "1025", SMTP_USER: "", EMAIL_PENGIRIM: "HARMONI <harmoni@contoh.go.id>",
  VAPID_PUBLIC_KEY: kunci.publicKey, VAPID_PRIVATE_KEY: kunci.privateKey, VAPID_KONTAK: "mailto:uji@contoh.go.id",
  CLAMAV_HOST: process.env.CLAMAV_HOST ?? "localhost", CLAMAV_PORT: "3310", FOLDER_BERKAS: path.resolve(".uji/berkas"), MODE_PROTOTIPE: "ya",
  // Bot tiruan dijalankan oleh ujinya sendiri. Tidak ada pesan uji yang sampai ke Telegram.
  TELEGRAM_API: "http://127.0.0.1:3199", TELEGRAM_BOT_TOKEN: "uji", TELEGRAM_BOT_NAMA: "harmoni_uji_bot",
};
