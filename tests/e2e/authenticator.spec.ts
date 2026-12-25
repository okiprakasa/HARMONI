import AxeBuilder from "@axe-core/playwright";
import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { kodeTotp, langkahPada } from "@/lib/totp";
import { db, idBaru, kirim, masuk, surat, suratLama } from "./bantu";
import { ALAMAT } from "./lingkungan.mjs";

const orangBaru = async (nama: string) => {
  const email = `aman${idBaru()}@contoh.go.id`;
  return db.pengguna.create({ data: { nama, email, peran: "ptsp" } });
};
const kodeEmail = async (r: APIRequestContext, email: string) => {
  const lama = await suratLama(email);
  await kirim(r, "/api/masuk/mulai", { email });
  return /Kode masuk Anda: (\d{6})/.exec(await surat(email, /Kode masuk Anda/, lama))![1]!;
};
const kini = (rahasia: string, geser = 0) => kodeTotp(rahasia, langkahPada(Date.now()) + geser);
const salahDari = (rahasia: string) => { const b = [-2, -1, 0, 1, 2].map((g) => kini(rahasia, g)); return ["000000", "111111", "222222", "333333", "444444", "555555"].find((x) => !b.includes(x))!; };
/** Kode yang sama tidak bisa dipakai dua kali, jadi hitungannya dimundurkan sebelum langkah uji berikutnya. */
const segarkan = (pengguna_id: string) => db.authenticator.update({ where: { pengguna_id }, data: { langkah_terakhir: 0 } });

test("memasang authenticator, masuk dengan dua langkah, lalu dengan kode cadangan", async ({ page, context }) => {
  const p = await orangBaru("Pegawai Aman Contoh");
  await masuk(context, p.email);
  await page.goto("/akun");
  await page.getByRole("button", { name: "Pasang authenticator" }).click();
  const dialog = page.getByRole("dialog");
  const rahasia = (await dialog.locator(".kunci").innerText()).replace(/\s/g, "");
  await expect(dialog.getByRole("img", { name: /Kode QR/ })).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);
  if (process.env.GAMBAR) await page.screenshot({ path: `${process.env.GAMBAR}/${test.info().project.name}-pasang.png` });
  await dialog.getByLabel(/Isi 6 angka/).fill("12");
  await dialog.getByRole("button", { name: "Aktifkan authenticator" }).click();
  await expect(dialog.getByText("Kode belum lengkap")).toBeVisible();
  await dialog.getByLabel(/Isi 6 angka/).fill(salahDari(rahasia));
  await dialog.getByRole("button", { name: "Aktifkan authenticator" }).click();
  await expect(dialog.getByText("Kode belum cocok")).toBeVisible();
  // Belum terbukti, jadi masuk belum berubah.
  expect((await db.authenticator.findUniqueOrThrow({ where: { pengguna_id: p.id } })).aktif_pada).toBeNull();
  await dialog.getByLabel(/Isi 6 angka/).fill(kini(rahasia));
  await dialog.getByRole("button", { name: "Aktifkan authenticator" }).click();
  await expect(page.getByRole("heading", { name: "Simpan kode cadangan" })).toBeFocused();
  // Escape tidak membuang kode yang hanya tampil sekali.
  await page.keyboard.press("Escape");
  const cadangan = await page.locator(".kode-cadangan li").allInnerTexts();
  expect(new Set(cadangan).size).toBe(8);
  if (process.env.GAMBAR) await page.screenshot({ path: `${process.env.GAMBAR}/${test.info().project.name}-cadangan.png` });
  await page.getByRole("button", { name: "Sudah saya simpan" }).click();
  await expect(page.getByText("Sisa kode cadangan: 8.")).toBeVisible();
  await surat(p.email, /Authenticator dipasang/);
  // Kunci dan kode cadangan tidak tersimpan dalam bentuk yang bisa dibaca.
  const a = await db.authenticator.findUniqueOrThrow({ where: { pengguna_id: p.id } });
  expect(JSON.stringify(a)).not.toContain(rahasia);
  for (const k of cadangan) expect(JSON.stringify(a)).not.toContain(k);

  for (const cara of ["authenticator", "cadangan"] as const) {
    await context.clearCookies();
    await segarkan(p.id);
    const lama = await suratLama(p.email);
    await page.goto("/masuk");
    await page.getByLabel("Email").fill(p.email);
    await page.getByRole("button", { name: "Kirim kode masuk" }).click();
    await page.getByLabel("Kode masuk").fill(/Kode masuk Anda: (\d{6})/.exec(await surat(p.email, /Kode masuk Anda/, lama))![1]!);
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    await expect(page.getByLabel("Kode authenticator")).toBeVisible();
    expect((await context.cookies()).some((c) => c.name === "harmoni_sesi")).toBe(false);
    if (process.env.GAMBAR) await page.screenshot({ path: `${process.env.GAMBAR}/${test.info().project.name}-langkah-${cara}.png` });
    if (cara === "cadangan") {
      await page.getByRole("button", { name: /Pakai kode cadangan/ }).click();
      await page.getByLabel("Kode cadangan").fill(cadangan[0]!.toLowerCase());
    } else await page.getByLabel("Kode authenticator").fill(kini(rahasia));
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    await expect(page).toHaveURL(/cari/);
  }
  await page.goto("/akun");
  await expect(page.getByText("Sisa kode cadangan: 7.")).toBeVisible();
  await segarkan(p.id);
  await page.getByRole("button", { name: "Matikan authenticator" }).click();
  await page.getByRole("dialog").getByLabel(/Kode authenticator/).fill(kini(rahasia));
  await page.getByRole("dialog").getByRole("button", { name: "Matikan authenticator" }).click();
  await expect(page.getByRole("button", { name: "Pasang authenticator" })).toBeVisible();
});

test("langkah kedua tidak bisa dilewati, diulang, atau ditebak", async ({ request, context, page, playwright }) => {
  const p = await orangBaru("Pegawai Tebakan Contoh");
  await masuk(context, p.email);
  const { rahasia } = await (await kirim(page.request, "/api/authenticator")).json();
  const { kode_cadangan } = await (await kirim(page.request, "/api/authenticator", { kode: kini(rahasia) }, "PUT")).json();
  const dua = (r: APIRequestContext, kode: string) => kirim(r, "/api/masuk/authenticator", { email: p.email, kode });
  // Kode yang baru dipakai untuk memasang tidak berlaku lagi, dan tanpa kode email langkah kedua ditolak.
  expect((await dua(request, kini(rahasia, 1))).status()).toBe(401);
  const satu = async () => { const j = await kirim(request, "/api/masuk/selesai", { email: p.email, kode: await kodeEmail(request, p.email) }); expect(await j.json()).toEqual({ lanjut: "authenticator" }); };
  await satu();
  // Peramban lain tidak bisa menumpang langkah pertama orang lain.
  const lain = await playwright.request.newContext({ baseURL: ALAMAT });
  await segarkan(p.id);
  expect((await dua(lain, kini(rahasia))).status()).toBe(401);
  await lain.dispose();
  // Dua kiriman serentak dengan kode yang sama hanya menghasilkan satu sesi.
  const kode = kini(rahasia), hasil = await Promise.all([dua(request, kode), dua(request, kode)]);
  expect(hasil.filter((x) => x.ok()).length).toBe(1);
  await satu();
  expect((await dua(request, kode)).status()).toBe(422);
  expect((await dua(request, kode_cadangan[0])).status()).toBe(200);
  await satu();
  expect((await dua(request, kode_cadangan[0])).status()).toBe(422);
  await segarkan(p.id);
  // Kode cadangan bekas di atas sudah memakai satu dari lima percobaan.
  for (let i = 0; i < 3; i++) expect((await dua(request, salahDari(rahasia))).status()).toBe(422);
  // Kode cadangan di percobaan terakhir juga salah, lalu pemiliknya diberi tahu dan tercatat.
  expect((await dua(request, "AAAA-AAAA-AAAA")).status()).toBe(422);
  await surat(p.email, /beberapa kali salah mengisi kode authenticator/);
  expect(await db.log_audit.count({ where: { objek_id: p.id, tindakan: { startsWith: "Menghentikan masuk" } } })).toBe(1);
  await satu();
  expect((await dua(request, "12")).status()).toBe(422);
  expect((await db.otp.findFirstOrThrow({ where: { email: p.email, guna: "langkah2" }, orderBy: { dibuat_pada: "desc" } })).percobaan).toBe(0);
  await db.otp.updateMany({ where: { email: p.email, guna: "langkah2" }, data: { dipakai: new Date() } });
  // Yang sudah habis ditolak tanpa memotong jatah harian.
  const jatah = () => db.batas_laju.count({ where: { kunci: { startsWith: "authenticator-masuk", endsWith: p.id } } }), semula = await jatah();
  for (let i = 0; i < 3; i++) expect((await dua(request, kini(rahasia))).status()).toBe(401);
  expect(await jatah()).toBe(semula);
  // Jatah sehari tetap berlaku walaupun kode email baru terus diminta.
  const habiskan = (tempat: string) => db.batas_laju.createMany({ data: Array.from({ length: 30 }, () => ({ kunci: `authenticator-${tempat}:${p.id}` })) });
  // Jatah orang asing yang habis tidak mengunci pemilik di perangkat yang pernah ia pakai.
  await habiskan("masuk");
  await satu();
  expect((await dua(request, kini(rahasia))).status()).toBe(200);
  await segarkan(p.id);
  await habiskan("masuk-kenal");
  await satu();
  expect((await dua(request, kini(rahasia))).status()).toBe(429);
});

test("authenticator hanya dilepas oleh petugas yang berhak", async ({ page, context }) => {
  const p = await orangBaru("Pegawai Hilang Contoh");
  const usaha = await db.pengguna.findUniqueOrThrow({ where: { email: "importir1@perusahaan.contoh" } });
  const pasang = (pengguna_id: string) => db.authenticator.upsert({ where: { pengguna_id }, update: {}, create: { pengguna_id, rahasia: "uji", aktif_pada: new Date() } });
  await pasang(p.id);
  const sesi = await masuk(context, p.email);
  const lepas = async (akun: string, id: string) => { await masuk(context, akun); return (await kirim(page.request, `/api/pengguna/${id}/authenticator`, {}, "DELETE")).status(); };
  for (const akun of ["kasi1", "pelaksana1", "ptsp", "importir2@perusahaan.contoh"]) expect(await lepas(akun, p.id), akun).toBe(403);
  expect(await lepas("tu", p.id)).toBe(404);
  const admin = await db.pengguna.findUniqueOrThrow({ where: { email: "admin@contoh.go.id" } });
  expect(await lepas("admin", admin.id)).toBe(422);
  try {
    await pasang(usaha.id);
    expect(await lepas("admin", usaha.id)).toBe(404);
    expect(await lepas("tu", usaha.id)).toBe(200);
  } finally { await db.authenticator.deleteMany({ where: { pengguna_id: usaha.id } }); }
  await masuk(context, "admin");
  await page.goto("/pengaturan/pengguna");
  await page.getByRole("button", { name: `Lepas authenticator, ${p.nama}` }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Lepas authenticator" }).click();
  await expect(page.getByText("Authenticator dilepas.")).toBeVisible();
  expect(await db.authenticator.count({ where: { pengguna_id: p.id } })).toBe(0);
  expect(await db.sesi.count({ where: { pengguna_id: sesi.id } })).toBe(0);
  expect(await db.log_audit.count({ where: { objek_id: p.id, tindakan: "Melepas authenticator pengguna" } })).toBe(1);
});
