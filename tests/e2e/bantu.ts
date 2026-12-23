import type { APIRequestContext, BrowserContext } from "@playwright/test";
import { expect } from "@playwright/test";
import { db } from "@/lib/db";
import { hashKode, tokenAcak } from "@/lib/kripto";
export { db };
const ASAL = "http://localhost:3100";

/** Membuat sesi langsung di basis data. Jalur OTP diuji tersendiri. */
export async function masuk(ctx: BrowserContext, akun: string) {
  await ctx.clearCookies();
  const p = await db.pengguna.findUniqueOrThrow({ where: { email: `${akun}@contoh.go.id` } });
  const token = tokenAcak();
  await db.sesi.create({ data: { pengguna_id: p.id, token_hash: hashKode("sesi", token), kedaluwarsa: new Date(Date.now() + 3_600_000) } });
  await ctx.addCookies([{ name: "harmoni_sesi", value: token, url: ASAL, httpOnly: true, sameSite: "Lax" }]);
  return p;
}
let ke = 0;
export const kirim = (r: APIRequestContext, alamat: string, data: unknown = {}, method = "POST") =>
  r.fetch(alamat, { method, data, headers: { origin: ASAL, "x-forwarded-for": `10.0.${process.pid % 250}.${++ke % 250}` } });
export const idBaru = () => `8${String(Date.now()).slice(-7)}${Math.floor(Math.random() * 900 + 100)}`;
export const berkasId = async (id_nadine: string) => (await db.permohonan.findFirstOrThrow({ where: { id_nadine, dibatalkan_pada: null } })).id;

export async function surat(ke: string, pola: RegExp): Promise<string> {
  let isi = "";
  await expect.poll(async () => {
    const r = await (await fetch(`http://localhost:8025/api/v1/search?query=${encodeURIComponent(`to:"${ke}"`)}`)).json();
    for (const m of r.messages ?? []) {
      const s = await (await fetch(`http://localhost:8025/api/v1/message/${m.ID}`)).json();
      if (pola.test(s.Text)) { isi = s.Text; return true; }
    }
    return false;
  }, { timeout: 20_000 }).toBe(true);
  return isi;
}
export async function daftar(r: APIRequestContext, lain: Record<string, unknown> = {}) {
  const id_nadine = idBaru();
  const j = await kirim(r, "/api/permohonan", { id_nadine, perusahaan: "PT Uji Contoh", nama_barang: "Barang Uji Contoh", tanggal_diterima: "2026-08-06", ...lain });
  expect(j.status(), await j.text()).toBe(200);
  return (await j.json()) as { id: string; id_nadine: string; kode: string };
}
