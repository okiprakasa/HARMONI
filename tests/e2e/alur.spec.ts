import { expect, test } from "@playwright/test";
import { ASAL, berkasId, daftar, db, idBaru, kirim, masuk, surat, suratLama } from "./bantu";
import { ALAMAT } from "./lingkungan.mjs";

test("masuk dengan OTP, dan email tak terdaftar mendapat jawaban yang sama", async ({ page, request }) => {
  const lama = await suratLama("direktur@contoh.go.id");
  await page.goto("/masuk");
  await page.getByLabel("Email").fill("direktur@contoh.go.id");
  await page.getByRole("button", { name: "Kirim kode masuk" }).click();
  await expect(page.getByText("kode 6 angka sudah dikirim")).toBeVisible();
  const kode = /Kode masuk Anda: (\d{6})/.exec(await surat("direktur@contoh.go.id", /Kode masuk Anda/, lama))![1]!;
  await page.getByLabel("Kode masuk").fill(kode === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page.getByText("Kode salah atau sudah kedaluwarsa")).toBeVisible();
  await page.getByLabel("Kode masuk").fill(kode);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL(/dasbor/);
  const a = await kirim(request, "/api/masuk/mulai", { email: "direktur@contoh.go.id" });
  const b = await kirim(request, "/api/masuk/mulai", { email: "tidakada@contoh.go.id" });
  expect([a.status(), await a.text()]).toEqual([b.status(), await b.text()]);
});

test("OTP terkunci setelah lima tebakan salah", async ({ request }) => {
  const lama = await suratLama("kasi2@contoh.go.id");
  await kirim(request, "/api/masuk/mulai", { email: "kasi2@contoh.go.id" });
  const kode = /Kode masuk Anda: (\d{6})/.exec(await surat("kasi2@contoh.go.id", /Kode masuk Anda/, lama))![1]!;
  for (let i = 0; i < 5; i++) expect((await kirim(request, "/api/masuk/selesai", { email: "kasi2@contoh.go.id", kode: String((Number(kode) + 1 + i) % 1_000_000).padStart(6, "0") })).status()).toBe(401);
  expect((await kirim(request, "/api/masuk/selesai", { email: "kasi2@contoh.go.id", kode })).status()).toBe(401);
});

test("TU mendaftarkan, kode sampai di email, publik melacak tanpa data rahasia", async ({ page, context, browser }) => {
  const id = idBaru(), email = `p${id}@perusahaan.contoh`;
  await masuk(context, "tu");
  await page.goto("/permohonan/baru");
  await page.getByLabel("ID Nadine permohonan").fill(id);
  await page.getByLabel("Nama perusahaan").fill("PT Rahasia Contoh");
  await page.getByLabel("Email pemohon").fill(email);
  await page.getByLabel("Uraian barang").fill("Barang Rahasia Contoh");
  await page.getByLabel("NPWP").fill("0000000000000000");
  await page.getByRole("button", { name: "Daftarkan permohonan" }).click();
  const kode = await page.locator('[data-uji="kode"]').innerText();
  expect(kode).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
  expect(await surat(email, /Kode verifikasi/)).toContain(kode);
  const b = await db.permohonan.findFirstOrThrow({ where: { id_nadine: id }, include: { importir: true } });
  expect(b.kode_verifikasi).not.toContain(kode);
  expect(b.importir.npwp).not.toContain("0000000000000000");

  const luar = await browser.newPage();
  await luar.goto("/");
  const lacak = async (i: string, k: string) => {
    await luar.getByLabel("ID Nadine permohonan").fill(i);
    await luar.getByLabel("Kode verifikasi").fill(k);
    const [r] = await Promise.all([luar.waitForResponse("**/api/lacak"), luar.getByRole("button", { name: "Lacak permohonan" }).click()]);
    return { status: r.status(), teks: await r.text() };
  };
  const salahKode = await lacak(id, kode === "AAAAAA" ? "BBBBBB" : "AAAAAA");
  const salahId = await lacak("70000001", kode);
  expect(salahKode).toEqual(salahId);
  expect(salahKode.status).toBe(404);
  const benar = await lacak(id, kode.toLowerCase());
  expect(Object.keys(JSON.parse(benar.teks)).sort()).toEqual(["id_nadine", "jejak", "tahap"]);
  expect(benar.teks).not.toContain("Rahasia");
  await expect(luar.getByText(/Permohonan diterima pada/)).toBeVisible();
  await luar.close();
});

test("batas percobaan lacak per ID berlaku untuk tiap alamat, tanpa mengunci orang lain", async ({ request }) => {
  const id_nadine = idBaru();
  const kode = [];
  const lacak = (ip: string) => request.post("/api/lacak", { data: { id_nadine, kode: "AAAAAA" }, headers: { origin: ASAL, "x-forwarded-for": ip } });
  for (let i = 0; i < 11; i++) kode.push((await lacak(`2001:db8:${id_nadine.slice(-4)}:1::${i + 1}`)).status());
  expect(kode).toEqual([...Array(10).fill(404), 429]);
  expect((await lacak(`2001:db8:${id_nadine.slice(-4)}:2::1`)).status(), "alamat lain tidak ikut terkunci").toBe(404);
});

test("pelaksana memindahkan status sampai terbit, lewat permintaan data dan uji lab", async ({ page, context }) => {
  await masuk(context, "tu");
  const { id, id_nadine, kode } = await daftar(page.request, { seksi: "Seksi Contoh I", ada_contoh: true, contoh_diminta: true });
  await page.goto(`/permohonan/${id}`);
  await page.getByRole("button", { name: "Catat disposisi" }).click();
  await expect(page.getByText("Status tersimpan: Dalam disposisi.")).toBeVisible();
  // Kembalikan tanggal ke masa lampau supaya alur contoh Lampiran A bisa diputar.
  await db.riwayat_status.updateMany({ where: { permohonan_id: id }, data: { tanggal_kejadian: new Date("2026-08-06") } });

  await masuk(context, "kasi1");
  await page.goto(`/permohonan/${id}`);
  await page.getByRole("button", { name: "Bagikan berkas" }).click();
  await page.getByLabel("Pelaksana", { exact: true }).selectOption({ label: await page.locator("option", { hasText: "Analis Contoh Dua" }).innerText() });
  await page.getByRole("button", { name: "Simpan pelaksana" }).click();
  await expect(page.getByText("Berkas sudah dibagikan.")).toBeVisible();

  await masuk(context, "pelaksana2");
  await page.goto(`/permohonan/${id}`);
  const isi = async (tombol: string, tanggal: string, lain: Record<string, string> = {}) => {
    await page.getByRole("button", { name: tombol, exact: true }).click();
    const d = page.getByRole("dialog");
    await d.locator('input[name="tanggal"]').fill(tanggal);
    for (const [k, v] of Object.entries(lain)) await d.locator(`[name="${k}"]`).fill(v);
    await d.getByRole("button", { name: "Simpan status" }).click();
    await expect(d).toBeHidden();
  };
  await isi("Pakai tanggal lain atau catatan", "2026-08-07");
  // Data wajib ditolak server bila kosong.
  await page.getByRole("button", { name: "Catat permintaan data" }).click();
  await page.getByRole("button", { name: "Simpan status" }).click();
  await expect(page.getByText("Nomor surat permintaan data belum diisi.")).toBeVisible();
  await page.getByRole("button", { name: "Tidak jadi" }).click();

  await isi("Catat permintaan data", "2026-08-12", { nomor: "S-UJI-1/2026" });
  await expect(page.getByText("batas pemohon 3 September 2026", { exact: false }).first()).toBeVisible();
  await isi("Nyatakan data lengkap", "2026-09-01");
  await expect(page.getByText("Batas 13 Oktober 2026.", { exact: false })).toBeVisible();
  await isi("Catat uji lab", "2026-09-02", { nomor: "ND-UJI-1/2026" });
  await expect(page.getByText("Hitungan berhenti sementara", { exact: false })).toBeVisible();
  await isi("Catat hasil lab", "2026-09-09", { nomor: "SHPIB-UJI-1/2026" });
  await expect(page.getByText("Batas 21 Oktober 2026.", { exact: false })).toBeVisible();

  // Satu ketukan lalu urungkan
  await page.getByRole("button", { name: "Mulai penyusunan kajian" }).click();
  await expect(page.getByText("Status tersimpan: Penyusunan kajian.")).toBeVisible();
  await page.getByRole("button", { name: "Urungkan", exact: true }).click();
  await expect(page.getByText("Status kembali ke: Hasil lab diterima.")).toBeVisible();
  await expect(page.getByText("Status yang pernah diurungkan (1)")).toBeVisible();

  // Jaringan lambat: dialog berikutnya tidak boleh terisi untuk status yang salah.
  await page.route(`**/permohonan/${id}*`, async (rute) => { await new Promise((s) => setTimeout(s, 700)); await rute.continue(); });
  await isi("Pakai tanggal lain atau catatan", "2026-09-10");
  await isi("Pakai tanggal lain atau catatan", "2026-09-24");
  await isi("Pakai tanggal lain atau catatan", "2026-09-29");
  await isi("Catat PKSI terbit", "2026-09-30", { nomor: `PKSI-UJI-${id_nadine}`, pos_tetap: "1901.90.99" });
  await expect(page.getByText("30 Oktober 2026")).toBeVisible();
  await expect(page.locator(".jejak li.sekarang")).toContainText("PKSI terbit");
  const akhir = await db.riwayat_status.findMany({ where: { permohonan_id: id, tanggal_kejadian: { gte: new Date("2026-09-10") } }, orderBy: { tanggal_kejadian: "asc" } });
  expect(akhir.filter((x) => x.tanggal_kejadian < new Date("2026-10-01")).map((x) => x.tanggal_kejadian.toISOString().slice(0, 10))).toEqual(["2026-09-10", "2026-09-24", "2026-09-29", "2026-09-30"]);

  const luar = await (await kirim(page.request, "/api/lacak", { id_nadine, kode })).json();
  expect(luar.jejak.map((j: { judul: string }) => j.judul)).toEqual(["Diterima", "Penelitian", "Menunggu data pemohon", "Penelitian", "Uji laboratorium", "Penelitian", "Penyelesaian keputusan", "Terbit"]);
});

test("Lampiran A: angka kasus 1, 2, dan 3 tampil di detail", async ({ page, context }) => {
  await masuk(context, "kasubdit");
  await page.goto(`/permohonan/${await berkasId("90001234")}`);
  const tiga = page.locator(".tiga");
  await expect(tiga).toContainText("15 hari");
  await expect(tiga).toContainText("37 hari");
  await expect(tiga).toContainText("18 hari");
  await expect(tiga).toContainText("Batas 21 Oktober 2026");
  await expect(page.getByText("30 Oktober 2026")).toBeVisible();
  await page.goto(`/permohonan/${await berkasId("90001235")}`);
  await expect(tiga).toContainText("Batas 13 Oktober 2026");
  await expect(page.locator(".jejak")).toContainText("3 September 2026");
  await page.goto(`/permohonan/${await berkasId("90001236")}`);
  await expect(page.getByText("Batas data pemohon lewat")).toBeVisible();
});

test("kasus 3: pelaksana diberi tahu sekali pada 4 September dan status tidak berubah", async () => {
  const { periksaBatas } = await import("@/lib/pekerjaan");
  const id = await berkasId("90001236");
  // Hanya berkas ini, karena uji lain yang berjalan bersamaan bisa punya batas yang sama.
  const kunci = { startsWith: `data-lewat:2026-09-03:${id}` };
  // Tunggu pemeriksaan harian saat server menyala, supaya tidak menyela uji ini.
  await expect.poll(() => db.notifikasi.count({ where: { kunci_unik: kunci } })).toBe(1);
  await db.notifikasi.deleteMany({ where: { kunci_unik: kunci } });
  await periksaBatas("2026-09-03");
  expect(await db.notifikasi.count({ where: { kunci_unik: kunci } })).toBe(0);
  await periksaBatas("2026-09-04");
  await periksaBatas("2026-09-05");
  expect(await db.notifikasi.count({ where: { kunci_unik: kunci } })).toBe(1);
  expect((await db.permohonan.findUniqueOrThrow({ where: { id } })).status).toBe("permintaan_data");
});

test("PTSP menemukan permohonan dengan empat cara, tanpa hitungan hari dan catatan internal", async ({ page, context }) => {
  await masuk(context, "ptsp");
  await page.goto("/cari");
  for (const kata of ["90001234", "rasa nusantara", "susu base", "PKSI-CTH-01"]) {
    const jawaban = page.waitForResponse((r) => r.url().endsWith("/api/cari") && r.request().postData()?.includes(kata) === true);
    await page.getByLabel("Cari permohonan").fill(kata);
    expect((await (await jawaban).json()).map((x: { id_nadine: string }) => x.id_nadine)).toContain("90001234");
    await expect(page.locator(".daftar li").filter({ hasText: "90001234" })).toContainText("Terbit");
  }
  await page.locator(".daftar li").filter({ hasText: "90001234" }).getByRole("link").click();
  await expect(page.locator(".jejak li.sekarang")).toContainText("Keputusan telah terbit pada 30 September 2026.");
  await expect(page.getByText("1901.90.99")).toBeVisible();
  const html = await page.content();
  for (const rahasia of ["hari kerja menurut", "Kadar lemak nabati", "SHPIB-CTH", "ND-CTH", "21 Oktober 2026"]) expect(html).not.toContain(rahasia);
});

test("server menolak peran yang tidak berhak", async ({ context, page }) => {
  const id = await berkasId("90001240");
  const status = { dari: "penyusunan_kajian", ke: "reviu", tanggal: "2026-12-01" };
  const TOLAK: [string, string, unknown?, string?][] = [
    ["ptsp", `/api/permohonan/${id}/status`, status], ["kasubdit", `/api/permohonan/${id}/status`, status], ["direktur", `/api/permohonan/${id}/status`, status],
    ["pelaksana2", `/api/permohonan/${id}/status`, status], ["kasi2", `/api/permohonan/${id}/status`, status], ["tu", `/api/permohonan/${id}/status`, status], ["admin", "/api/cari", { q: "" }],
    ["pelaksana1", "/api/permohonan", {}], ["ptsp", "/api/permohonan", {}], ["pelaksana1", `/api/permohonan/${id}/bagikan`, {}], ["pelaksana1", `/api/permohonan/${id}/kode`],
    ["kasi1", "/api/pengaturan", {}], ["kasi1", "/api/pengguna", {}], ["tu", "/api/libur", {}], ["ptsp", "/api/faq", {}], ["pelaksana1", "/api/impor", {}],
  ];
  for (const [akun, alamat, isi, cara] of TOLAK) {
    await masuk(context, akun);
    expect((await kirim(page.request, alamat, isi, cara)).status(), `${akun} ${alamat}`).toBe(403);
  }
  for (const [akun, hal] of [["ptsp", "/dasbor"], ["pelaksana1", "/pengaturan"], ["ptsp", "/berkas"], ["admin", "/cari"], ["direktur", "/permohonan/baru"], ["kasi1", "/pengaturan/audit"]] as const) {
    await masuk(context, akun);
    expect((await page.request.get(hal)).status(), `${akun} ${hal}`).toBe(403);
  }
  await context.clearCookies();
  expect((await kirim(page.request, "/api/cari", { q: "" })).status()).toBe(401);
  await masuk(context, "tu");
  expect((await page.request.post("/api/cari", { data: { q: "" }, headers: { origin: "https://situs-lain.contoh" } })).status()).toBe(403);
});

test("akun yang dinonaktifkan langsung kehilangan akses", async ({ context, page }) => {
  const email = `sementara${idBaru()}@contoh.go.id`;
  await db.pengguna.create({ data: { nama: "Pegawai Sementara Contoh", email, peran: "ptsp" } });
  const p = await masuk(context, email.split("@")[0]!);
  expect((await kirim(page.request, "/api/cari", { q: "" })).status()).toBe(200);
  await db.pengguna.update({ where: { id: p.id }, data: { aktif: false } });
  expect((await kirim(page.request, "/api/cari", { q: "" })).status()).toBe(401);
});

test("keluar dari semua perangkat mengakhiri sesi di perangkat lain", async ({ page, context, browser }) => {
  // Akun sendiri, supaya sesi uji lain yang berjalan bersamaan tidak ikut berakhir.
  const akun = `keluar${idBaru()}`;
  await db.pengguna.create({ data: { nama: "Pegawai Uji Contoh", email: `${akun}@contoh.go.id`, peran: "kasubdit" } });
  const p = await masuk(context, akun);
  const lain = await browser.newContext({ baseURL: ALAMAT });
  await masuk(lain, akun);
  await db.langganan_push.create({ data: { pengguna_id: p.id, endpoint: `https://fcm.googleapis.com/uji-${idBaru()}`, p256dh: "x", auth: "x" } });
  expect((await lain.request.get("/akun", { maxRedirects: 0 })).status()).toBe(200);
  await page.goto("/akun");
  await page.getByRole("button", { name: "Keluar dari semua perangkat" }).click();
  await page.locator("dialog").getByRole("button", { name: "Keluar dari semua perangkat" }).click();
  await expect(page).toHaveURL("/");
  expect((await lain.request.get("/akun", { maxRedirects: 0 })).status()).toBe(307);
  expect(await db.langganan_push.count({ where: { pengguna_id: p.id } })).toBe(0);
  expect(await db.log_audit.count({ where: { pelaku_id: p.id, tindakan: "Keluar dari semua perangkat" } })).toBeGreaterThan(0);
  await lain.close();
});

test("pembatalan tercatat, tidak menghapus, dan ID bisa didaftarkan ulang", async ({ context, page }) => {
  await masuk(context, "tu");
  const a = await daftar(page.request);
  expect((await kirim(page.request, "/api/permohonan", { id_nadine: a.id_nadine, perusahaan: "PT Uji Contoh", nama_barang: "Kembar", tanggal_diterima: "2026-08-06" })).status()).toBe(409);
  expect((await kirim(page.request, `/api/permohonan/${a.id}/batalkan`, { alasan: "Salah daftar" })).status()).toBe(200);
  expect(await db.permohonan.count({ where: { id: a.id } })).toBe(1);
  expect((await kirim(page.request, "/api/lacak", { id_nadine: a.id_nadine, kode: a.kode })).status()).toBe(404);
  expect((await kirim(page.request, "/api/permohonan", { id_nadine: a.id_nadine, perusahaan: "PT Uji Contoh", nama_barang: "Benar", tanggal_diterima: "2026-08-06" })).status()).toBe(200);
  expect(await db.log_audit.count({ where: { objek_id: a.id } })).toBe(2);
  await expect(db.log_audit.deleteMany({ where: { objek_id: a.id } })).rejects.toThrow();
});
