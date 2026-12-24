import { expect, test } from "@playwright/test";
import { hariKerjaMulai, tambahHariKalender } from "@/lib/hari-kerja";
import { transaksi } from "@/lib/layanan/permohonan";
import { buatTiket, naikkanTiket } from "@/lib/layanan/tiket";
import { ambilLibur } from "@/lib/pengaturan";
import { hariIni, isi, keDate } from "@/lib/waktu";
import { daftar, db, idBaru, kirim, masuk } from "./bantu";

const orang = (akun: string) => db.pengguna.findUniqueOrThrow({ where: { email: `${akun}@contoh.go.id` } });
const penerima = async (id: string) => (await db.notifikasi.findMany({ where: { tautan: `/tiket/${id}` }, include: { pengguna: true }, orderBy: { dibuat_pada: "asc" } })).map((n) => n.pengguna!.email.split("@")[0]).sort();
const tiket = (id: string) => db.tiket.findUniqueOrThrow({ where: { id } });

// Berurutan karena jadwal piket hari ini dipakai bersama.
test.describe.serial("tanya analis", () => {
  let piket = "";
  test.beforeAll(async () => { piket = hariKerjaMulai(hariIni(), await ambilLibur()); });

  test("pertanyaan masuk ke petugas piket, dijawab, lalu menjadi FAQ setelah disetujui Kasi", async ({ page, context, browser }) => {
    const petugas = await orang("pelaksana2"), topik = `Topik uji ${idBaru()}`, jawaban = `Jawaban uji ${idBaru()}`;
    await masuk(context, "kasi1");
    await page.goto(`/tiket/piket?minggu=${piket}`);
    await page.locator(`[name="${piket}"]`).selectOption(petugas.id);
    await page.getByRole("button", { name: "Simpan jadwal piket" }).click();
    await expect(page.getByText("Jadwal piket tersimpan.")).toBeVisible();
    expect(await db.log_audit.count({ where: { tindakan: "Mengubah jadwal piket" } })).toBeGreaterThan(0);

    await masuk(context, "ptsp");
    await page.goto("/tiket");
    await page.getByRole("link", { name: "Buat pertanyaan" }).click();
    await page.getByLabel("Topik").fill(topik);
    await page.getByRole("button", { name: "Kirim pertanyaan" }).click();
    await expect(page.getByText("Pertanyaan belum diisi.")).toBeVisible();
    await page.getByLabel("Pertanyaan", { exact: true }).fill("Apakah brosur berbahasa Inggris diterima?");
    await page.getByRole("button", { name: "Kirim pertanyaan" }).click();
    await expect(page.getByRole("heading", { name: topik })).toBeVisible();
    const id = page.url().split("/").pop()!;
    expect((await tiket(id)).petugas_id).toBe(petugas.id);
    expect(await penerima(id)).toEqual(["pelaksana2"]);

    await masuk(context, "pelaksana1");
    expect((await kirim(page.request, `/api/tiket/${id}/pesan`, { isi: "Bukan petugasnya" })).status()).toBe(403);
    await page.goto(`/tiket/${id}`);
    await expect(page.getByRole("button", { name: "Kirim jawaban" })).toHaveCount(0);

    await masuk(context, "pelaksana2");
    await page.goto("/tiket");
    await page.locator("section").filter({ hasText: "Perlu Anda jawab" }).getByRole("link", { name: topik }).click();
    await page.getByLabel("Jawaban", { exact: true }).fill(jawaban);
    await page.getByRole("button", { name: "Kirim jawaban" }).click();
    await expect(page.getByText("Jawaban terkirim.")).toBeVisible();
    await expect(page.getByText("Jawaban ini bersifat bimbingan dan bukan penetapan klasifikasi. Penetapan hanya melalui PKSI sesuai PMK 194/PMK.04/2016.")).toBeVisible();
    expect(await penerima(id)).toEqual(["pelaksana2", "ptsp"]);

    const umum = await browser.newPage();
    await page.getByRole("button", { name: "Jadikan FAQ" }).click();
    await expect(page.locator("dialog").getByLabel("Jawaban")).toHaveValue(jawaban);
    await page.locator("dialog").getByLabel("Dasar").fill("PMK 194/PMK.04/2016 Pasal 3");
    await page.getByRole("button", { name: "Ajukan ke Kasi" }).click();
    await expect(page.getByText("Diajukan menjadi FAQ, menunggu persetujuan Kasi.")).toBeVisible();
    const pesan = await db.pesan_tiket.findFirstOrThrow({ where: { tiket_id: id } });
    expect((await kirim(page.request, `/api/tiket/${id}/faq`, { pesan_id: pesan.id, topik, pertanyaan: "Lagi", jawaban, dasar: "Uji" })).status()).toBe(409);
    expect((await kirim(page.request, `/api/faq/${pesan.faq_id}/setujui`, { setuju: true })).status()).toBe(403);
    await umum.goto("/faq");
    expect(await umum.content()).not.toContain(jawaban);
    await masuk(context, "kasi1");
    await page.goto("/faq/kelola");
    await page.locator("article").filter({ hasText: jawaban }).getByRole("button", { name: "Setujui dan tampilkan" }).click();
    await expect(page.getByText("FAQ sudah tampil untuk umum.")).toBeVisible();
    await umum.reload();
    expect(await umum.content()).toContain(jawaban);
    await umum.close();
    await page.goto(`/tiket/${id}`);
    await expect(page.getByText("Sudah tampil di FAQ.")).toBeVisible();
  });

  test("tiket yang lewat target naik ke Kasi satu kali", async ({ page, context }) => {
    await masuk(context, "ptsp");
    const buat = async () => (await (await kirim(page.request, "/api/tiket", { topik: "Uji target", pertanyaan: "Uji" })).json()).id as string;
    const [telat, tepat] = [await buat(), await buat()];
    await masuk(context, "pelaksana2");
    expect((await kirim(page.request, `/api/tiket/${tepat}/pesan`, { isi: "Dijawab tepat waktu" })).status()).toBe(200);
    const batas = isi((await tiket(telat)).batas);
    expect(batas > piket || batas === piket).toBe(true);
    await naikkanTiket(batas);
    expect((await tiket(telat)).naik_pada).toBeNull();
    const besok = tambahHariKalender(batas, 1);
    await naikkanTiket(besok);
    await naikkanTiket(besok);
    expect((await tiket(telat)).naik_pada).not.toBeNull();
    expect(await penerima(telat)).toEqual(["kasi1", "pelaksana2"]);
    expect((await tiket(tepat)).naik_pada).toBeNull();
    await masuk(context, "kasi1");
    const p3 = await orang("pelaksana3");
    await page.goto(`/tiket/${telat}`);
    await page.getByRole("button", { name: "Alihkan ke petugas lain" }).click();
    await page.getByLabel("Petugas yang menjawab").selectOption(p3.id);
    await page.getByRole("button", { name: "Alihkan tiket" }).click();
    await expect(page.getByText("Tiket dialihkan.")).toBeVisible();
    expect(await penerima(telat)).toEqual(["kasi1", "pelaksana2", "pelaksana3"]);
    await masuk(context, "pelaksana3");
    expect((await kirim(page.request, `/api/tiket/${telat}/pesan`, { isi: "Jawaban pengganti" })).status()).toBe(200);
  });

  test("tanpa petugas piket, tiket masuk ke Kasi seksi berkasnya", async ({ page, context }) => {
    await masuk(context, "kasi2");
    expect((await kirim(page.request, "/api/piket", { hari: { [piket]: "" } }, "PUT")).status()).toBe(200);
    await masuk(context, "tu");
    const b = await daftar(page.request);
    await db.permohonan.update({ where: { id: b.id }, data: { seksi: "Seksi Contoh II" } });
    await masuk(context, "ptsp");
    const buat = async (id_nadine: string) => kirim(page.request, "/api/tiket", { topik: "Uji piket kosong", pertanyaan: "Uji", id_nadine });
    expect((await buat("70000009")).status()).toBe(422);
    const umum = (await (await buat("")).json()).id, terkait = (await (await buat(b.id_nadine)).json()).id;
    expect((await tiket(umum)).petugas_id).toBeNull();
    expect(await penerima(umum)).toEqual(["kasi1", "kasi2"]);
    expect(await penerima(terkait)).toEqual(["kasi2"]);
    await masuk(context, "kasi2");
    expect((await kirim(page.request, `/api/tiket/${terkait}/pesan`, { isi: "Dijawab Kasi" })).status()).toBe(200);
    // Pertanyaan lanjutan membuka tiket lagi, dan tiket yang selesai tidak bisa ditambah.
    await masuk(context, "ptsp");
    expect((await kirim(page.request, `/api/tiket/${terkait}/pesan`, { isi: "Satu lagi" })).status()).toBe(200);
    expect((await tiket(terkait)).status).toBe("menunggu");
    await page.goto(`/tiket/${terkait}`);
    await page.getByRole("button", { name: "Tandai selesai" }).click();
    await page.locator("dialog").getByRole("button", { name: "Tandai selesai" }).click();
    await expect(page.getByText("Tiket sudah selesai.")).toBeVisible();
    expect((await kirim(page.request, `/api/tiket/${terkait}/pesan`, { isi: "Terlambat" })).status()).toBe(409);
  });

  test("tiket hari Sabtu masuk ke petugas hari Senin", async () => {
    const [ptsp, p1] = [await orang("ptsp"), await orang("pelaksana1")];
    await db.piket.upsert({ where: { tanggal: keDate("2027-04-05") }, create: { tanggal: keDate("2027-04-05"), pengguna_id: p1.id }, update: { pengguna_id: p1.id } });
    const { id } = await transaksi((k) => buatTiket(k, { topik: "Uji Sabtu", pertanyaan: "Uji", id_nadine: null }, ptsp, "2027-04-03"));
    const t = await tiket(id);
    expect([t.petugas_id, isi(t.batas)]).toEqual([p1.id, "2027-04-05"]);
  });
});

test("tiket dan jadwal piket tertutup bagi peran lain", async ({ page, context, request }) => {
  const { id } = await db.tiket.findFirstOrThrow({ where: { topik: "Barang contoh" } });
  for (const akun of ["tu", "direktur", "admin"]) {
    await masuk(context, akun);
    for (const h of ["/tiket", `/tiket/${id}`, "/tiket/piket"]) expect((await page.request.get(h)).status(), `${akun} ${h}`).toBe(403);
    expect((await kirim(page.request, `/api/tiket/${id}/pesan`, { isi: "x" })).status()).toBe(403);
  }
  await masuk(context, "ptsp");
  expect((await page.request.get("/tiket/piket")).status()).toBe(403);
  await masuk(context, "kasubdit");
  expect((await kirim(page.request, `/api/tiket/${id}/pesan`, { isi: "x" })).status()).toBe(403);
  await masuk(context, "pelaksana1");
  expect((await kirim(page.request, "/api/tiket", { topik: "x", pertanyaan: "x" })).status()).toBe(403);
  expect((await kirim(page.request, "/api/piket", { hari: { "2027-03-09": "" } }, "PUT")).status()).toBe(403);
  await masuk(context, "kasi1");
  const p1 = await orang("pelaksana1");
  expect((await kirim(page.request, "/api/piket", { hari: { "2026-01-05": p1.id } }, "PUT")).status()).toBe(422);
  expect((await kirim(page.request, "/api/piket", { hari: { "2027-03-13": p1.id } }, "PUT")).status()).toBe(422);
  expect((await kirim(page.request, "/api/piket", { hari: { "2027-03-09": "", "2027-03-16": "" } }, "PUT")).status()).toBe(422);
  expect((await kirim(request, `/api/tiket/${id}/pesan`, { isi: "x" })).status()).toBe(401);
});
