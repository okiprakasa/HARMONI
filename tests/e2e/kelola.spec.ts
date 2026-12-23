import { expect, test } from "@playwright/test";
import writeExcelFile from "write-excel-file/node";
import { berkasId, daftar, db, idBaru, kirim, masuk } from "./bantu";
import { ALAMAT } from "./lingkungan.mjs";
const ASAL = { origin: ALAMAT };

test("FAQ awal tampil, suntingan baru tayang setelah disetujui Kasi", async ({ page, context, browser }) => {
  const umum = await browser.newPage();
  await umum.goto("/faq");
  expect(await umum.locator("details").count()).toBeGreaterThanOrEqual(11);
  await masuk(context, "pelaksana1");
  await page.goto("/faq/kelola");
  const baru = `Tidak. Satu formulir untuk satu barang. ${idBaru()}`;
  await page.locator("section").filter({ hasText: "Semua FAQ" }).locator("tr").filter({ hasText: "Bolehkah satu formulir" }).getByRole("button", { name: "Sunting" }).click();
  await page.getByLabel("Jawaban").fill(baru);
  await page.getByRole("button", { name: "Ajukan ke Kasi" }).click();
  await expect(page.getByText("menunggu persetujuan Kasi.")).toBeVisible();
  await umum.reload();
  expect(await umum.content()).not.toContain(baru);
  await masuk(context, "kasi1");
  await page.goto("/faq/kelola");
  await page.locator("article").filter({ hasText: baru }).getByRole("button", { name: "Setujui dan tampilkan" }).click();
  await expect(page.getByText("FAQ sudah tampil untuk umum.")).toBeVisible();
  await umum.reload();
  await umum.getByLabel("Cari pertanyaan").fill("satu formulir");
  await expect(umum.getByText(baru)).toBeVisible();
  await umum.close();
});

test("impor Excel menyimpan baris benar dan melaporkan baris bermasalah", async ({ page, context }) => {
  await masuk(context, "tu");
  const baik = idBaru(), lab = idBaru();
  const kepala = ["ID Nadine", "Nama perusahaan", "Uraian barang", "Tanggal diterima", "Email pelaksana", "Tanggal sampai di pelaksana", "Nomor ND uji lab", "Tanggal ND uji lab", "Nomor SHPIB", "Tanggal SHPIB", "Status terakhir", "Tanggal status", "Nomor surat status", "Pos tarif penetapan"];
  const baris = [
    [baik, "PT Impor Contoh", "Bubuk Contoh", "06/08/2026"],
    [lab, "PT Impor Contoh", "Susu Contoh", "6 Agustus 2026", "pelaksana1@contoh.go.id", "2026-08-07", "ND-1", "2026-08-12", "SHPIB-1", "2026-09-09", "PKSI terbit", "2026-09-30", `PKSI-IMPOR-${lab}`, "19019099"],
    ["ABC", "PT Impor Contoh", "Salah ID", "2026-08-06"],
    ["90001234", "PT Impor Contoh", "ID kembar", "2026-08-06"],
    [idBaru(), "PT Impor Contoh", "Salah tanggal", "31/02/2026"],
    [idBaru(), "PT Impor Contoh", "Tanpa pos", "2026-08-06", "pelaksana1@contoh.go.id", "2026-08-07", "", "", "", "", "PKSI terbit", "2026-09-30", "PKSI-X", "1901"],
  ];
  const buffer = await writeExcelFile([kepala, ...baris].map((b) => kepala.map((_, i) => ({ value: b[i] ?? "", type: String })))).toBuffer();
  await page.goto("/impor");
  await page.getByLabel("Berkas Excel").setInputFiles({ name: "awal.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer });
  await page.getByRole("button", { name: "Periksa berkas" }).click();
  await expect(page.getByRole("heading", { name: "2 baris siap diimpor, 4 bermasalah" })).toBeVisible();
  expect(await db.permohonan.count({ where: { id_nadine: baik } })).toBe(0);
  for (const m of ["ID Nadine harus berupa angka", "sudah terdaftar", "Tanggal diterima tidak dikenali", "Pos tarif harus 8 digit"]) await expect(page.locator("tbody")).toContainText(m);
  await page.getByRole("button", { name: "Impor 2 baris yang benar" }).click();
  await expect(page.getByRole("heading", { name: "2 baris diimpor, 4 bermasalah" })).toBeVisible();
  await page.goto(`/permohonan/${await berkasId(lab)}`);
  for (const t of ["15 hari", "37 hari", "18 hari", "21 Oktober 2026"]) await expect(page.locator(".tiga")).toContainText(t);
});

test("templat impor lolos pemeriksaannya sendiri", async ({ page, context }) => {
  await masuk(context, "tu");
  const t = await page.request.get("/api/impor/templat");
  const r = await page.request.post("/api/impor", { headers: ASAL, multipart: { simpan: "tidak", berkas: { name: "t.xlsx", mimeType: "application/zip", buffer: await t.body() } } });
  expect((await r.json()).hasil).toEqual([{ baris: 2, id_nadine: "90009001" }]);
});

test("dokumen dipindai, virus ditahan, dan unduhan dibatasi serta dicatat", async ({ page, context }) => {
  await masuk(context, "tu");
  const { id } = await daftar(page.request);
  const unggah = (nama: string, isi: string) => page.request.post(`/api/permohonan/${id}/dokumen`, { headers: ASAL, multipart: { jenis: "permohonan", berkas: { name: nama, mimeType: "application/pdf", buffer: Buffer.from(isi) } } });
  const bersih = (await (await unggah("contoh.pdf", "%PDF-1.4\nisi contoh\n%%EOF")).json()).id;
  expect((await unggah("contoh.pdf", "bukan pdf")).status()).toBe(415);
  expect((await unggah("contoh.exe", "MZ")).status()).toBe(415);
  await expect.poll(async () => (await db.dokumen.findUniqueOrThrow({ where: { id: bersih } })).status_pindai, { timeout: 30_000 }).toBe("bersih");
  // Tanda uji antivirus EICAR, dipecah supaya berkas ini sendiri tidak terdeteksi. ClamAV mengenalinya hanya bila berada di awal berkas.
  const eicar = ["X5O!P%@AP[4\\PZX54(P^)7CC)7}$", "EICAR-STANDARD-ANTIVIRUS-TEST-FILE", "!$H+H*"].join("");
  const { pindai } = await import("@/lib/pindai");
  expect(await pindai(Buffer.from(eicar))).toBe("terinfeksi");
  await db.dokumen.update({ where: { id: bersih }, data: { status_pindai: "terinfeksi" } });
  expect((await page.request.get(`/api/dokumen/${bersih}`)).status()).toBe(423);
  await db.dokumen.update({ where: { id: bersih }, data: { status_pindai: "menunggu" } });
  expect((await page.request.get(`/api/dokumen/${bersih}`)).status()).toBe(200);
  await masuk(context, "pelaksana1");
  expect((await page.request.get(`/api/dokumen/${bersih}`)).status()).toBe(423);
  await db.dokumen.update({ where: { id: bersih }, data: { status_pindai: "bersih" } });
  const r = await page.request.get(`/api/dokumen/${bersih}`);
  expect([r.status(), r.headers()["content-disposition"]]).toEqual([200, "attachment; filename*=UTF-8''contoh.pdf"]);
  for (const akun of ["ptsp", "admin"]) { await masuk(context, akun); expect((await page.request.get(`/api/dokumen/${bersih}`)).status()).toBe(403); }
  await context.clearCookies();
  expect((await page.request.get(`/api/dokumen/${bersih}`)).status()).toBe(401);
  expect(await db.log_audit.count({ where: { objek_id: bersih, tindakan: "Mengunduh dokumen" } })).toBe(2);
});

test.describe.serial("pengaturan", () => {
  const isi = (acuan_jam: string) => ({ kunci: "aturan_jam", berlaku_mulai: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date()), dasar_tertulis: "Keputusan uji", nilai: { acuan_jam, batas_keputusan: 30, batas_data: 14, batas_ambil_contoh: 30, peringatan_kuning: 5 } });
  test("acuan baru hanya berlaku untuk permohonan baru", async ({ page, context }) => {
    await masuk(context, "admin");
    expect((await kirim(page.request, "/api/pengaturan", { ...isi("sesuai_bunyi_pmk"), berlaku_mulai: "2026-01-01" })).status()).toBe(422);
    expect((await kirim(page.request, "/api/pengaturan", { ...isi("sesuai_bunyi_pmk"), dasar_tertulis: "" })).status()).toBe(422);
    expect((await kirim(page.request, "/api/pengaturan", isi("sesuai_bunyi_pmk"))).status()).toBe(200);
    await masuk(context, "tu");
    const { id } = await daftar(page.request, { tanggal_diterima: isi("").berlaku_mulai });
    await page.goto(`/permohonan/${id}`);
    await expect(page.getByText("Acuan: sesuai bunyi PMK 194/PMK.04/2016 Pasal 5 ayat (1).", { exact: false })).toBeVisible();
    await page.goto(`/permohonan/${await berkasId("90001234")}`);
    await expect(page.getByText("Acuan: setelah hasil lab.", { exact: false })).toBeVisible();
    await masuk(context, "admin");
    expect((await kirim(page.request, "/api/pengaturan", isi("setelah_hasil_lab"))).status()).toBe(200);
  });
  test("kolom PTSP bisa dimatikan lewat layar dan hilang dari jawaban server", async ({ page, context }) => {
    const ubah = async (nyala: boolean) => {
      await masuk(context, "admin");
      await page.goto("/pengaturan/kolom");
      await page.getByLabel("Nama analis untuk PTSP").setChecked(nyala);
      await page.getByLabel("Dasar tertulis").fill("Uji kolom");
      await page.getByRole("button", { name: "Simpan pengaturan" }).click();
      await expect(page.getByText("langsung berlaku.")).toBeVisible();
      await masuk(context, "ptsp");
      const t = await db.tiket.findFirstOrThrow({ where: { topik: "Barang contoh" }, orderBy: { nomor: "asc" } });
      const halaman = await Promise.all(["/tiket", `/tiket/${t.id}`].map(async (h) => (await page.request.get(h)).text()));
      return [await (await kirim(page.request, "/api/cari", { q: "90001234" })).text(), ...halaman];
    };
    const tertutup = await ubah(false);
    for (const t of tertutup) expect(t).not.toContain("Analis Contoh");
    expect(tertutup[2]).toContain("Analis Klasbar");
    const terbuka = await ubah(true);
    expect(terbuka[0]).toContain("Analis Contoh Satu");
    expect(terbuka[2]).toContain("Analis Contoh");
  });
});

test("notifikasi mencoba ulang saat layanan push gagal sesaat, lalu menjelaskan sebabnya", async ({ page, context }) => {
  await masuk(context, "pelaksana3");
  await page.addInitScript(() => {
    // Peramban tanpa layar selalu menolak izin, jadi izinnya ditiru.
    Object.defineProperty(Notification, "permission", { get: () => "granted" });
    Notification.requestPermission = async () => "granted";
    const w = window as unknown as { coba: number; pulih: boolean };
    w.coba = 0;
    PushManager.prototype.getSubscription = async () => null;
    PushManager.prototype.subscribe = async () => {
      w.coba++;
      if (!w.pulih) throw new DOMException("Registration failed - push service error", "AbortError");
      return { toJSON: () => ({ endpoint: "https://fcm.googleapis.com/uji-ulang", keys: { p256dh: "x", auth: "x" } }), unsubscribe: async () => true } as unknown as PushSubscription;
    };
  });
  await page.goto("/akun");
  const tombol = page.getByRole("button", { name: "Aktifkan notifikasi" });
  await tombol.click();
  await expect(page.locator('[data-uji="sebab"]')).toContainText("AbortError: Registration failed - push service error");
  expect(await page.evaluate(() => (window as unknown as { coba: number }).coba)).toBe(3);
  await page.evaluate(() => { (window as unknown as { pulih: boolean }).pulih = true; });
  await tombol.click();
  await expect(page.getByText("Notifikasi aktif di perangkat ini.")).toBeVisible();
});

test("alamat push di luar layanan resmi ditolak", async ({ page, context }) => {
  await masuk(context, "pelaksana1");
  const keys = { p256dh: "x", auth: "y" };
  expect((await kirim(page.request, "/api/push", { endpoint: "https://169.254.169.254/x", keys })).status()).toBe(422);
  expect((await kirim(page.request, "/api/push", { endpoint: "https://web.push.apple.com.jahat.contoh/x", keys })).status()).toBe(422);
  const endpoint = "https://web.push.apple.com/uji";
  expect((await kirim(page.request, "/api/push", { endpoint, keys })).status()).toBe(200);
  await kirim(page.request, "/api/push", { endpoint }, "DELETE");
});
