import { createHmac, randomBytes } from "node:crypto";
import { samaHash } from "./kripto";

/** Kode authenticator menurut RFC 6238: SHA-1, 6 angka, berganti tiap 30 detik. Semua aplikasi authenticator memakai susunan ini. */
const HURUF = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", DETIK = 30;

export function keBase32(b: Uint8Array): string {
  const bit = Array.from(b, (x) => x.toString(2).padStart(8, "0")).join("");
  return (bit.match(/.{1,5}/g) ?? []).map((x) => HURUF[parseInt(x.padEnd(5, "0"), 2)]).join("");
}
export function dariBase32(s: string): Buffer {
  const bit = Array.from(s, (h) => HURUF.indexOf(h).toString(2).padStart(5, "0")).join("");
  return Buffer.from((bit.match(/.{8}/g) ?? []).map((x) => parseInt(x, 2)));
}
export const rahasiaBaru = () => keBase32(randomBytes(20));

export function kodeTotp(rahasia: string, langkah: number): string {
  const urutan = Buffer.alloc(8);
  urutan.writeBigUInt64BE(BigInt(langkah));
  const h = createHmac("sha1", dariBase32(rahasia)).update(urutan).digest();
  return String((h.readUInt32BE(h.at(-1)! & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
export const langkahPada = (ms: number) => Math.floor(ms / 1000 / DETIK);

/** Langkah waktu yang cocok, atau null. Jam HP boleh meleset satu langkah ke depan atau ke belakang. */
export function cocokTotp(rahasia: string, kode: string, ms = Date.now()): number | null {
  const kini = langkahPada(ms);
  return [kini, kini - 1, kini + 1].find((l) => samaHash(kodeTotp(rahasia, l), kode)) ?? null;
}
export const alamatTotp = (rahasia: string, email: string) =>
  `otpauth://totp/${encodeURIComponent(`HARMONI:${email}`)}?secret=${rahasia}&issuer=HARMONI`;
