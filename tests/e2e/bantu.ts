import type { APIRequestContext, BrowserContext } from "@playwright/test";
import { expect } from "@playwright/test";
import { db } from "@/lib/db";
import { hashKode, tokenAcak } from "@/lib/kripto";
import { ALAMAT } from "./lingkungan.mjs";
export { db };
export const ASAL = ALAMAT;

/** Membuat sesi langsung di basis data. Jalur OTP diuji tersendiri. */
export async function masuk(ctx: BrowserContext, akun: string) {
  await ctx.clearCookies();
  const p = await db.pengguna.findUniqueOrThrow({ where: { email: akun.includes("@") ? akun : `${akun}@contoh.go.id` } });
  const token = tokenAcak();
  await db.sesi.create({ data: { pengguna_id: p.id, token_hash: hashKode("sesi", token), kedaluwarsa: new Date(Date.now() + 3_600_000) } });
  await ctx.addCookies([{ name: "harmoni_sesi", value: token, url: ASAL, httpOnly: true, sameSite: "Lax" }]);
  return p;
}
let ke = 0;
export const kirim = (r: APIRequestContext, alamat: string, data: unknown = {}, method = "POST") =>
  r.fetch(alamat, { method, data, headers: { origin: ASAL, "x-forwarded-for": `10.0.${process.pid % 250}.${++ke % 250}` } });
let terakhir = 0;
/** Tidak pernah kembar: waktunya selalu naik di satu proses, dan tiga digit akhirnya berbeda di tiap proses uji. */
export const idBaru = () => {
  terakhir = Math.max(terakhir + 1, Date.now());
  return `8${String(terakhir).slice(-7)}${String(Number(process.env.TEST_WORKER_INDEX ?? 0) % 1000).padStart(3, "0")}`;
};
export const berkasId = async (id_nadine: string) => (await db.permohonan.findFirstOrThrow({ where: { id_nadine, dibatalkan_pada: null } })).id;

const kotak = async (ke: string): Promise<{ ID: string }[]> =>
  (await (await fetch(`http://localhost:8025/api/v1/search?query=${encodeURIComponent(`to:"${ke}"`)}`)).json()).messages ?? [];
/** Surat yang sudah ada sebelum uji. Kotak email uji tidak dikosongkan antarputaran. */
export const suratLama = async (ke: string) => new Set((await kotak(ke)).map((m) => m.ID));

export async function surat(ke: string, pola: RegExp, lama = new Set<string>()): Promise<string> {
  let isi = "";
  await expect.poll(async () => {
    for (const m of (await kotak(ke)).filter((x) => !lama.has(x.ID))) {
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
