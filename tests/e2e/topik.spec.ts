import { expect, test, type Page } from "@playwright/test";
import { pdf, pdfPindai } from "./berkas-contoh";
import { db, idBaru, kirim, masuk } from "./bantu";

/** Susunan kartu di daftar Nadine dengan isi fiktif. */
const kartu = (nomor: string, urgensi: string, hal: string, id: string, ...tag: string[]) => [nomor, urgensi, "01 Des", hal, "Subdirektorat Contoh", `ID: ${id}`, "content_copy", "TagND:", ...tag, ""].join("\n");
const siapMenerima = (page: Page) => page.waitForFunction(() => { const d = new DataTransfer(); d.items.add(new File([], "contoh.pdf")); return !document.body.dispatchEvent(new DragEvent("dragover", { dataTransfer: d, bubbles: true, cancelable: true })); });
const tempel = (page: Page, teks: string) => page.evaluate((t) => { const d = new DataTransfer(); d.setData("text/plain", t); return !document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); }, teks);
const naskah = (nomor: string, hal: string) => ({ nomor, hal, jenis: "hasil", asal: "masuk", tanggal: "2026-12-01", id_nadine: null, tag: [] });

test("satu tempelan menjadi topik menurut tag, tanpa naskah rahasia dan tanpa naskah kembar", async ({ page, context }) => {
  const u = idBaru().slice(-6), nama = `TOPIK_${u}`, p = await masuk(context, "pelaksana2");
  const teks = kartu(`UND-${u}/CTH/2026`, "Segera", "Undangan rapat kakao contoh", `7${u}1`, nama, "Rapat") + kartu(`R-${u}/CTH/2026`, "Rahasia", `Hal tertutup ${u}`, `7${u}2`, nama)
    + kartu(`UND-${u}/CTH/2026`, "Segera", "Undangan rapat kakao contoh", `7${u}3`, nama) + kartu(`ND-${u}/CTH/2026`, "Biasa", "Hasil rapat kakao contoh", `7${u}4`, nama);
  await page.goto("/topik");
  await expect.poll(async () => (await page.getByRole("dialog").count()) || tempel(page, teks)).toBeTruthy();
  const d = page.getByRole("dialog", { name: "Tempel dari Nadine" });
  await expect(d.getByRole("status").first()).toContainText("2 naskah terbaca. 1 naskah rahasia atau terbatas dibuang.");
  // Tag yang ada di semua kartu langsung tercentang, tag lain menunggu dipilih.
  await expect(d.getByRole("checkbox", { name: nama })).toBeChecked();
  await expect(d.getByRole("checkbox", { name: "Rapat" })).not.toBeChecked();
  await d.getByRole("button", { name: "Simpan ke 1 topik" }).click();
  await expect(page.getByRole("heading", { name: nama })).toBeVisible();
  const t = await db.topik.findFirstOrThrow({ where: { nama, pemilik_id: p.id }, include: { naskah: { orderBy: { kunci: "asc" } } } });
  expect(t.naskah.map((n) => [n.nomor, n.jenis])).toEqual([[`ND-${u}/CTH/2026`, "hasil"], [`UND-${u}/CTH/2026`, "undangan"]]);
  expect(await db.naskah_topik.count({ where: { hal: { contains: `Hal tertutup ${u}` } } })).toBe(0);
  // Menempel lagi hanya melengkapi. Isi naskah tidak masuk log audit.
  const lagi = await kirim(page.request, `/api/topik/${t.id}/naskah`, { naskah: [{ ...naskah(`und-${u}/cth/2026`, "Undangan rapat kakao contoh"), id_nadine: `7${u}5` }] });
  expect(await lagi.json()).toEqual({ baru: 0, sudah: 1 });
  expect((await db.naskah_topik.findFirstOrThrow({ where: { topik_id: t.id, jenis: "undangan" } })).id_nadine).toHaveLength(2);
  expect(JSON.stringify(await db.log_audit.findMany({ where: { objek: "topik", objek_id: t.id } }))).not.toMatch(/kakao|TOPIK_/);
});

test("topik hanya terlihat pemiliknya sampai dibagikan, dan yang lain tidak bisa mengubahnya", async ({ page, context }) => {
  const u = idBaru().slice(-6);
  await masuk(context, "pelaksana3");
  const { id } = await (await kirim(page.request, "/api/topik", { nama: `Tertutup ${u}` })).json();
  expect((await kirim(page.request, "/api/topik", { nama: `tertutup_${u}` })).status()).toBe(409);
  expect((await kirim(page.request, `/api/topik/${id}/naskah`, { naskah: [naskah(`ND-${u}/CTH/2026`, "Hasil rapat contoh")] })).status()).toBe(200);
  const milikLain = await db.naskah_topik.findFirstOrThrow({ where: { topik: { nama: "TOPIK_A" } } });
  expect((await kirim(page.request, `/api/topik/${id}/ubah-naskah`, { naskah_id: milikLain.id, jenis: "lain", tanggal: null })).status()).toBe(404);

  await masuk(context, "kasi2");
  expect((await page.goto(`/topik/${id}`))!.status()).toBe(404);
  expect((await kirim(page.request, `/api/topik/${id}/naskah`, { naskah: [naskah("ND-1/CTH/2026", "Hasil")] })).status()).toBe(404);
  await masuk(context, "pelaksana3");
  expect((await kirim(page.request, `/api/topik/${id}/bagikan`, { dibagikan: true })).status()).toBe(200);
  await masuk(context, "kasi2");
  await page.goto(`/topik/${id}`);
  await expect(page.getByText("Dibagikan oleh Analis Contoh Tiga.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Tempel dari Nadine" })).toHaveCount(0);
  for (const [aksi, isi] of [["tarik", {}], ["bagikan", { dibagikan: false }], ["ubah", { nama: "Diambil alih" }], ["tindak", { isi: "Tidak boleh" }]] as const) expect((await kirim(page.request, `/api/topik/${id}/${aksi}`, isi)).status(), aksi).toBe(403);
  for (const akun of ["tu", "ptsp", "kasubdit", "direktur", "admin", "importir1@perusahaan.contoh"]) {
    await masuk(context, akun);
    expect((await page.goto(`/topik/${id}`))!.status(), akun).toBe(403);
    expect((await kirim(page.request, "/api/topik", { nama: "Tidak boleh" })).status(), akun).toBe(403);
  }
});

test("isi surat menjadi tindak lanjut setelah diperiksa, dan surat rahasia ditolak", async ({ page, context }) => {
  const u = idBaru().slice(-6), nomor = `ND-${u}/CTH/2026`;
  await masuk(context, "pelaksana3");
  const { id } = await (await kirim(page.request, "/api/topik", { nama: `Rapat ${u}` })).json();
  await kirim(page.request, `/api/topik/${id}/naskah`, { naskah: [naskah(nomor, "Hasil rapat contoh"), { ...naskah(`ND-9${u}/CTH/2026`, "Hasil rapat lain"), tanggal: "2026-11-01" }] });
  const surat = (sifat: string) => pdf(["NOTA DINAS", `Nomor : ${nomor}`, `Sifat : ${sifat}`, "Hal : Hasil rapat contoh", `Menindaklanjuti undangan nomor UND-${u}/CTH/2026, disampaikan sebagai berikut:`, "1. Direktorat Contoh Satu akan menyampaikan data kakao contoh paling lambat 30 Desember 2030.", "2. Balai Contoh diminta untuk menguji ulang barang contoh."]);
  await page.goto(`/topik/${id}`);
  await siapMenerima(page);
  const d = page.getByRole("dialog", { name: "Baca isi surat" }), pilih = (isi: Buffer) => d.locator('input[type="file"]').setInputFiles({ name: "surat.pdf", mimeType: "application/pdf", buffer: isi });
  await page.getByRole("button", { name: "Baca isi surat" }).click();
  await pilih(surat("Rahasia"));
  await expect(d.getByRole("alert")).toContainText("rahasia atau terbatas", { timeout: 30_000 });
  await expect(d.getByRole("button", { name: "Simpan isi naskah" })).toHaveCount(0);
  await pilih(surat("Segera"));
  await expect(d.getByLabel("Pelaku").first()).toHaveValue("Direktorat Contoh Satu", { timeout: 30_000 });
  await expect(d.getByLabel("Tenggat").first()).toHaveValue("2030-12-30");
  await expect(d.getByLabel("Naskah yang dibaca").locator("option:checked")).toContainText(nomor);
  await d.getByRole("checkbox", { name: "Simpan tindak lanjut 2" }).uncheck();
  await d.getByRole("button", { name: "Simpan isi naskah" }).click();
  await expect(page.getByText("Isi naskah tercatat dengan 1 tindak lanjut.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Dirujuk, tetapi belum ada di topik ini (1)" })).toBeVisible();
  expect((await db.naskah_topik.findFirstOrThrow({ where: { topik_id: id, nomor } })).rujukan).toEqual([`UND-${u}/CTH/2026`]);

  // Surat yang sama dibaca lagi: diberi tahu, dan tindak lanjut yang sudah tercatat tidak digandakan.
  await page.getByRole("button", { name: "Baca isi surat" }).click();
  await pilih(surat("Segera"));
  await expect(d.getByText("Isi naskah ini sudah pernah dicatat.")).toBeVisible({ timeout: 30_000 });
  await d.getByRole("checkbox", { name: "Simpan tindak lanjut 2" }).uncheck();
  await d.getByRole("button", { name: "Simpan isi naskah" }).click();
  await expect(page.getByText("Tidak ada tindak lanjut baru. 1 sudah tercatat sebelumnya.")).toBeVisible();

  const tindak = async () => (await db.tindak_lanjut.findMany({ where: { topik_id: id } })).map((t) => Boolean(t.selesai_pada));
  await page.getByRole("checkbox", { name: /^Selesai: Menyampaikan data kakao/ }).click();
  await expect(page.getByText("Semua tindak lanjut sudah selesai.")).toBeVisible();
  expect(await tindak()).toEqual([true]);
  await page.getByRole("button", { name: "Urungkan" }).click();
  await expect.poll(tindak).toEqual([false]);

  // Laci dan penggesernya menunjuk naskah yang sama.
  const geser = page.getByRole("slider");
  await expect(geser).toHaveAttribute("aria-valuetext", /Hasil rapat contoh/);
  await geser.press("ArrowLeft");
  await expect(geser).toHaveAttribute("aria-valuetext", /Hasil rapat lain/);
  await expect(page.locator(".laci-lembar.dipilih")).toHaveCount(1);
  await page.getByRole("button", { name: "Lebih baru" }).click();
  await expect(geser).toHaveAttribute("aria-valuetext", /Hasil rapat contoh/);
});

test("hasil pindai yang panjang memberi tahu halaman yang tidak dibaca", async ({ page, context }) => {
  await masuk(context, "pelaksana3");
  const { id } = await (await kirim(page.request, "/api/topik", { nama: `Pindai ${idBaru().slice(-6)}` })).json();
  await page.goto(`/topik/${id}`);
  await siapMenerima(page);
  const d = page.getByRole("dialog", { name: "Baca isi surat" }), pilih = (n: number) => d.locator('input[type="file"]').setInputFiles({ name: "pindai.pdf", mimeType: "application/pdf", buffer: pdfPindai(n) });
  await page.getByRole("button", { name: "Baca isi surat" }).click();
  await pilih(10);
  await expect(d.getByText("Hanya 8 dari 10 halaman yang dibaca.")).toBeVisible({ timeout: 40_000 });
  await pilih(1);
  await expect(d.getByText("Berkas ini hasil pindai")).toBeVisible({ timeout: 30_000 });
  await expect(d.getByText("halaman yang dibaca")).toHaveCount(0);
});
