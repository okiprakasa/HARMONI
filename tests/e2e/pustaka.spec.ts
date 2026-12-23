import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { berkasId, db, idBaru, kirim, masuk } from "./bantu";
import { ALAMAT } from "./lingkungan.mjs";
import { DOCX, docx, pdf } from "./berkas-contoh";

const ASAL = { origin: ALAMAT };
const kajian = async (nama: string) => (await db.kajian.findFirstOrThrow({ where: { nama_barang: nama }, orderBy: { dibuat_pada: "asc" } })).id;
type Berkas = { name: string; mimeType: string; buffer: Buffer };
const unggah = (r: APIRequestContext, berkas: Berkas, lain: Record<string, string> = {}) => r.post("/api/pustaka/arsip", { headers: ASAL, multipart: { berkas, ...lain } });
/** Hasil pindai: gambar dari halaman, tanpa teks yang bisa dipilih. */
async function pindaian(page: Page, baris: string[]) {
  const h = await page.context().newPage();
  await h.setViewportSize({ width: 1240, height: 700 });
  await h.setContent(`<body style="font:30px/1.7 Arial;padding:50px;background:#fff">${baris.map((b) => `<div>${b}</div>`).join("")}</body>`);
  const g = await h.screenshot();
  await h.close();
  return g;
}

test("20 dokumen contoh menghasilkan usulan tag yang bisa disetujui atau dibuang", async ({ page, context }) => {
  test.setTimeout(150_000);
  await masuk(context, "pelaksana3");
  const u = idBaru(), BAHAN = [["Susu skim", "1901.90.99"], ["Lemak nabati", "1517.90.90"], ["Resin epoksi", "3907.30.90"], ["Polietilena", "3920.10.90"], ["Baja", "7318.15.90"]] as const;
  const berkas: Berkas[] = [];
  for (let i = 1; i <= 20; i++) {
    const [bahan, pos] = BAHAN[i % 5]!, baris = [i % 2 ? "NOTA PENGANTAR KAJIAN" : "SURAT HASIL PENGUJIAN DAN IDENTIFIKASI BARANG", `Nama barang: Barang Arsip ${u} ${i}`, `Komposisi: ${bahan} ${10 + i}%`, `Ditetapkan pada pos tarif ${pos} berdasarkan KUMHS 1 dan 6.`, `Nomor PKSI-${u}-${i}/2026`];
    if (i <= 9) berkas.push({ name: `arsip-${u}-${i}.docx`, mimeType: DOCX, buffer: docx(baris) });
    else if (i <= 18) berkas.push({ name: `arsip-${u}-${i}.pdf`, mimeType: "application/pdf", buffer: pdf(baris) });
    else berkas.push({ name: `arsip-${u}-${i}.png`, mimeType: "image/png", buffer: await pindaian(page, baris) });
  }
  await page.goto("/pustaka/arsip");
  await page.getByLabel("Berkas", { exact: true }).setInputFiles(berkas);
  await page.getByRole("button", { name: "Unggah berkas arsip" }).click();
  await expect(page.getByText("20 berkas tersimpan dan sedang dibaca.")).toBeVisible({ timeout: 40_000 });
  const milik = { nama_berkas: { startsWith: `arsip-${u}-` } };
  await expect.poll(() => db.dokumen.count({ where: { ...milik, status_baca: "terbaca" } }), { timeout: 90_000 }).toBe(20);
  const isi = await db.kajian.findMany({ where: { dokumen: { some: milik } }, include: { tag: true, dokumen: true } });
  expect(isi).toHaveLength(20);
  for (const k of isi) {
    const jenis = new Set(k.tag.map((t) => t.jenis));
    for (const j of ["pos_hs", "komposisi", "kumhs", "nomor_pksi"]) expect(jenis.has(j), `${k.dokumen[0]!.nama_berkas}: ${j}`).toBe(true);
    expect(k.tag.every((t) => t.status === "usulan"), "belum ada yang dianggap disetujui").toBe(true);
    expect(k.nama_barang).toContain("Barang Arsip");
  }
  expect(await db.dokumen.count({ where: { ...milik, lewat_ocr: true } })).toBe(2);
  expect(await db.dokumen.count({ where: { ...milik, jenis: "shpib" } })).toBe(10);

  const satu = isi.find((k) => k.dokumen[0]!.nama_berkas === `arsip-${u}-1.docx`)!;
  await page.goto(`/pustaka/${satu.id}`);
  const usul = page.locator("section", { hasText: "Usulan tag" }).first();
  await usul.getByRole("checkbox", { name: /lemak nabati 11%/ }).check();
  await usul.getByRole("checkbox", { name: new RegExp(`^PKSI-${u}-1/2026`) }).check();
  await usul.getByRole("button", { name: "Setujui 2 tag" }).click();
  await expect(page.getByText("2 tag disetujui. 2 kolom kosong di lembar ikut terisi.")).toBeVisible();
  await usul.getByRole("checkbox", { name: /^KUMHS 6/ }).check();
  await usul.getByRole("button", { name: "Buang 1 tag" }).click();
  await expect(page.getByText("1 tag dibuang.")).toBeVisible();
  const hasil = await db.kajian.findUniqueOrThrow({ where: { id: satu.id }, include: { tag: true } });
  expect([hasil.nomor_pksi, hasil.komposisi]).toEqual([`PKSI-${u}-1/2026`, "lemak nabati 11%"]);
  expect(hasil.tag.find((t) => t.nilai === "KUMHS 6")?.status).toBe("dibuang");
  expect((hasil.ciri as { komposisi: string[] }).komposisi).toContain("lemak nabati");

  // Berkas yang sama ditolak, walau namanya berbeda.
  const lagi = await unggah(page.request, { ...berkas[0]!, name: "nama-lain.docx" });
  expect([lagi.status(), (await lagi.json()).galat]).toEqual([409, expect.stringContaining("sudah tersimpan")]);
});

test("mencari yang serupa menampilkan alasannya, termasuk lewat padanan istilah", async ({ page, context }) => {
  await masuk(context, "pelaksana1");
  await page.goto(`/pustaka/${await kajian("Susu Base Contoh 1L")}`);
  const serupa = page.locator("section", { has: page.getByRole("heading", { name: "Kajian serupa" }) });
  await expect(serupa.getByText(/Mirip karena pos 1901\.90 sama, sama-sama mengandung .*lemak nabati/).first()).toBeVisible();
  await serupa.getByRole("link", { name: "Bandingkan dengan Minuman Dasar Kopi Susu Contoh" }).click();
  await expect(page.getByRole("heading", { name: "Bandingkan kajian" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bentuk Berbeda" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pos tarif Sama" })).toBeVisible();
  await page.goto("/pustaka");
  const cari = async (q: string) => { await page.getByLabel("Cari di pustaka").fill(q); await expect(page.getByRole("heading", { name: /kajian cocok/ })).toBeVisible(); };
  for (const q of ["skim milk", "19.01", "1901.90.99", "PKSI-CTH-01", "SHPIB-CTH-01/2026"]) { await cari(q); await expect(page.getByRole("link", { name: /Susu Base Contoh 1L/ }).first(), q).toBeVisible(); }
  await cari("liquid beverage base with skim milk and vegetable fat");
  await expect(page.locator(".daftar .butir").first()).toContainText(/Susu Base Contoh 1L|Minuman Dasar Kopi/);
  await cari("otoritas pabean contoh").catch(() => {});
  await expect(page.getByRole("link", { name: /Contoh ruling minuman dasar susu/ })).toBeVisible();
  for (const q of ["' OR 1=1 --", "a & | ! ( :*", "%", "\\"]) expect((await kirim(page.request, "/api/pustaka/cari", { q })).status(), q).toBe(200);
  await page.goto(`/permohonan/${await berkasId("90001242")}`);
  await expect(page.getByRole("heading", { name: "Kajian serupa di pustaka" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Krimer Nabati Bubuk Contoh/ })).toContainText("Diganti");
});

test("kajian kedaluwarsa, diganti, dan perlu ditinjau jelas ditandai", async ({ page, context }) => {
  await masuk(context, "kasi2");
  await page.goto(`/pustaka/${await kajian("Minuman Dasar Kopi Susu Contoh")}`);
  await expect(page.getByText("Kedaluwarsa", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/habis pada 18 Mei 2025/)).toBeVisible();
  await page.goto(`/pustaka/${await kajian("Krimer Nabati Bubuk Contoh")}`);
  await expect(page.getByText(/Jangan dipakai sebagai acuan\. Diganti atau dibatalkan pada 2 April 2026/)).toBeVisible();
  // Banyak kajian sekaligus, dilihat dulu lalu ditandai.
  const u = idBaru(), buat = async (nama: string, pos_tarif: string) => (await (await kirim(page.request, "/api/pustaka", { nama_barang: nama, pos_tarif })).json()).id as string;
  const [kena, tidak] = [await buat(`Pompa Uji ${u}`, "8413.70.00"), await buat(`Kipas Uji ${u}`, "8414.59.00")];
  await masuk(context, "admin");
  await page.goto("/pustaka/tinjau");
  await page.getByLabel("Bab atau pos yang berubah").fill("8413.70");
  await page.getByLabel("Alasan").fill("BTKI contoh diperbarui.");
  await page.getByRole("button", { name: "Lihat kajian yang terkena" }).click();
  await expect(page.getByText(`Pompa Uji ${u}`)).toBeVisible();
  expect((await db.kajian.findUniqueOrThrow({ where: { id: kena } })).tinjau_pada, "belum berubah sebelum ditandai").toBeNull();
  await page.getByRole("button", { name: /^Tandai \d+ kajian$/ }).click();
  await expect(page.getByText(/kajian sudah ditandai/)).toBeVisible();
  expect((await db.kajian.findUniqueOrThrow({ where: { id: kena } })).tinjau_pada).not.toBeNull();
  expect((await db.kajian.findUniqueOrThrow({ where: { id: tidak } })).tinjau_pada).toBeNull();
  // Admin menandai, tetapi tidak membaca isi kajian.
  expect((await page.goto(`/pustaka/${kena}`))!.status()).toBe(403);
});

test("PTSP hanya melihat ringkasan yang sudah disetujui", async ({ page, context }) => {
  const r = page.request, u = idBaru(), jenis = `Barang ringkasan ${u}`;
  await masuk(context, "pelaksana1");
  const id = await kajian("Susu Base Contoh 1L");
  const sekrup = (await (await kirim(r, "/api/pustaka", { nama_barang: `Rahasia ${u}`, komposisi: "Baja 99%", pos_tarif: "7318.15.90" })).json()).id as string;
  for (const [alasan, pesan] of [["Kadar baja 99% menentukan.", "kadar"], ["Mengandung susu 12 persen.", "kadar"]] as const) {
    const j = await kirim(r, `/api/pustaka/${sekrup}/ringkasan`, { jenis_barang: jenis, pos: "7318.15", alasan });
    expect([j.status(), (await j.json()).galat]).toEqual([422, expect.stringContaining(pesan)]);
  }
  expect((await (await kirim(r, `/api/pustaka/${id}/ringkasan`, { jenis_barang: "Susu PT Rasa Nusantara Contoh", pos: "1901", alasan: "x" })).json()).galat).toContain("nama perusahaan");
  expect((await kirim(r, `/api/pustaka/${sekrup}/ringkasan`, { jenis_barang: jenis, pos: "7318.15", alasan: "Pengencang berulir dari logam." })).status()).toBe(200);
  expect((await kirim(r, `/api/pustaka/${sekrup}/putuskan-ringkasan`, { setuju: true, sidik: "x" })).status(), "pelaksana tidak menyetujui").toBe(403);
  await masuk(context, "ptsp");
  await page.goto("/ringkasan");
  await expect(page.getByText("Minuman dasar berbahan susu skim dan lemak nabati")).toBeVisible();
  await expect(page.getByText(jenis)).toHaveCount(0);
  await masuk(context, "kasi1");
  await page.goto("/pustaka/ringkasan");
  await page.getByRole("button", { name: `Setujui untuk PTSP, ${jenis}` }).click();
  await expect(page.getByText("Ringkasan sudah tampil untuk PTSP.")).toBeVisible();
  await masuk(context, "ptsp");
  await page.goto("/ringkasan");
  await expect(page.getByText(jenis)).toBeVisible();
  const kirimanHalaman = await (await r.get("/ringkasan")).text();
  for (const rahasia of [`Rahasia ${u}`, "Baja 99", "PT Rasa Nusantara", "PKSI-CTH-01", sekrup]) expect(kirimanHalaman, rahasia).not.toContain(rahasia);
  for (const h of ["/pustaka", `/pustaka/${sekrup}`, "/pustaka/arsip", "/pustaka/rujukan", "/pustaka/padanan", "/pustaka/ringkasan", `/pustaka/bandingkan?a=${id}&b=${sekrup}`]) expect((await page.goto(h))!.status(), h).toBe(403);
  expect((await kirim(r, "/api/pustaka/cari", { q: "baja" })).status()).toBe(403);
  // Berkas arsip juga tertutup.
  await masuk(context, "pelaksana1");
  const naik = await (await unggah(r, { name: `rahasia-${u}.docx`, mimeType: DOCX, buffer: docx([`Berkas ${u}`]) }, { kajian_id: sekrup })).json();
  for (const akun of ["ptsp", "admin", "importir1@perusahaan.contoh"]) { await masuk(context, akun); expect([403, 404], akun).toContain((await r.get(`/api/dokumen/${naik.id}`)).status()); }
});

test("lembar dari permohonan, pertimbangan, bentrok ubahan, dan penggabungan", async ({ page, context }) => {
  const r = page.request, u = idBaru();
  await masuk(context, "pelaksana1");
  await page.goto("/pustaka/baru");
  await page.getByLabel("Nama barang").fill(`Lembar Uji ${u}`);
  await page.getByRole("button", { name: "Tambah pos" }).click();
  await page.getByLabel("Pos", { exact: true }).fill("3920.10");
  await page.getByRole("button", { name: "Simpan lembar kajian" }).click();
  await expect(page.getByLabel("Alasan tidak dipilih")).toBeFocused();
  await page.getByLabel("Alasan tidak dipilih").fill("Lembarannya diperkuat kain.");
  await page.getByRole("button", { name: "Simpan lembar kajian" }).click();
  await expect(page.getByText("Lembarannya diperkuat kain.")).toBeVisible();
  await expect(page.getByText("Tidak dipilih", { exact: true })).toBeVisible();
  const id = page.url().split("/").pop()!, versi = (await db.kajian.findUniqueOrThrow({ where: { id } })).diubah_pada.toISOString();
  expect((await kirim(r, `/api/pustaka/${id}`, { nama_barang: `Lembar Uji ${u}`, versi }, "PUT")).status()).toBe(200);
  expect((await kirim(r, `/api/pustaka/${id}`, { nama_barang: "Menimpa", versi }, "PUT")).status(), "ubahan lama ditolak").toBe(409);
  // Nomor PKSI yang sama ditolak, lalu berkasnya bisa digabungkan.
  const nomor_pksi = `PKSI-${u}/2025`;
  expect((await kirim(r, `/api/pustaka/${id}`, { nama_barang: `Lembar Uji ${u}`, nomor_pksi }, "PUT")).status()).toBe(200);
  expect((await kirim(r, "/api/pustaka", { nama_barang: "Kembar", nomor_pksi })).status()).toBe(409);
  const naik = await (await unggah(r, { name: `susulan-${u}.docx`, mimeType: DOCX, buffer: docx([`Nama barang: Susulan ${u}`, `Nomor ${nomor_pksi}`]) })).json();
  await expect.poll(async () => (await db.dokumen.findUniqueOrThrow({ where: { id: naik.id } })).status_baca, { timeout: 40_000 }).toBe("terbaca");
  await page.goto(`/pustaka/${naik.kajian_id}`);
  await page.getByRole("button", { name: "Gabungkan ke lembar itu" }).click();
  await page.locator("dialog").getByRole("button", { name: "Gabungkan ke lembar itu" }).click();
  await expect(page).toHaveURL(new RegExp(`/pustaka/${id}$`));
  await expect(page.getByRole("link", { name: `susulan-${u}.docx` })).toBeVisible();
  expect((await page.goto(`/pustaka/${naik.kajian_id}`))!.status()).toBe(404);
  // Dari permohonan yang sudah ada, dan tidak pernah dua lembar.
  const b = await berkasId("90001240");
  await page.goto(`/permohonan/${b}`);
  await page.getByRole("button", { name: "Buat lembar kajian" }).click();
  await page.waitForURL(/\/pustaka\/[0-9a-f-]{36}\/sunting$/);
  await expect(page.getByLabel("Nama barang")).toHaveValue("Baut Baja Contoh M12");
  const kedua = await (await kirim(r, "/api/pustaka", { permohonan_id: b })).json();
  expect(page.url()).toContain(kedua.id);
  expect(await db.kajian.count({ where: { permohonan_id: b } })).toBe(1);
  // Yang hanya membaca tidak bisa mengubah.
  for (const akun of ["tu", "direktur", "kasubdit", "admin", "ptsp"]) { await masuk(context, akun); expect((await kirim(r, `/api/pustaka/${id}`, { nama_barang: "x" }, "PUT")).status(), akun).toBe(403); }
});

test("berkas rusak dilaporkan, dan padanan tidak boleh bertabrakan", async ({ page, context }) => {
  const r = page.request, u = idBaru();
  await masuk(context, "pelaksana2");
  const rusak = await (await unggah(r, { name: `rusak-${u}.pdf`, mimeType: "application/pdf", buffer: Buffer.from(`%PDF-1.4\n${u} bukan pdf`) })).json();
  await expect.poll(async () => (await db.dokumen.findUniqueOrThrow({ where: { id: rusak.id } })).status_baca, { timeout: 60_000 }).toBe("gagal");
  await page.goto(`/pustaka/${rusak.kajian_id}`);
  await expect(page.getByText("Isinya tidak terbaca")).toBeVisible();
  expect((await unggah(r, { name: "program.exe", mimeType: "application/octet-stream", buffer: Buffer.from("MZ") })).status()).toBe(415);
  const j = await kirim(r, "/api/pustaka/padanan", { jenis: "komposisi", istilah: `Bahan ${u}`, padanan: "Skim-Milk" });
  expect([j.status(), (await j.json()).galat]).toEqual([409, 'Salah satu kata sudah dipakai pada istilah "susu skim".']);
  expect((await kirim(r, "/api/pustaka", { nama_barang: `Barang Kata Lama ${u}`, komposisi: `zat${u}a` })).status()).toBe(200);
  expect((await kirim(r, "/api/pustaka/padanan", { jenis: "komposisi", istilah: `zat${u}a`, padanan: `zat${u}b` })).status()).toBe(200);
  await expect.poll(async () => (await (await kirim(r, "/api/pustaka/cari", { q: `zat${u}b` })).json()).kajian.length, { timeout: 30_000 }).toBeGreaterThan(0);
});
