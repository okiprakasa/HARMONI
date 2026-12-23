import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

function kunci(untuk: string): Buffer {
  const rahasia = process.env.KUNCI_RAHASIA;
  if (!rahasia || rahasia.length < 32) throw new Error("KUNCI_RAHASIA belum diisi. Jalankan npm run siapkan.");
  return Buffer.from(hkdfSync("sha256", rahasia, "harmoni", untuk, 32));
}

export const hashKode = (untuk: string, teks: string) => createHmac("sha256", kunci("hash")).update(`${untuk}:${teks}`).digest("hex");

export function samaHash(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function enkripsi(teks: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", kunci("enkripsi"), iv);
  const isi = Buffer.concat([c.update(teks, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), isi]).toString("base64");
}

export function dekripsi(sandi: string): string {
  const b = Buffer.from(sandi, "base64");
  const d = createDecipheriv("aes-256-gcm", kunci("enkripsi"), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}

export const tokenAcak = () => randomBytes(32).toString("base64url");
export const kodeOtp = () => String(randomInt(1_000_000)).padStart(6, "0");

// Tanpa 0/O dan 1/I/L.
const HURUF = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const kodeVerifikasi = () => Array.from({ length: 6 }, () => HURUF[randomInt(HURUF.length)]).join("");
export const rapikanKode = (k: string) => k.toUpperCase().replace(/[^A-Z0-9]/g, "");
