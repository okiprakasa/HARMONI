import { createServer } from "node:http";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { berkasId, daftar, db, idBaru, kirim, masuk, surat } from "./bantu";
import { ALAMAT, PORT_BOT } from "./lingkungan.mjs";

const ASAL = { origin: ALAMAT };
const [SATU, DUA] = ["importir1@perusahaan.contoh", "importir2@perusahaan.contoh"];
const unggah = (r: APIRequestContext, id: string, nama: string, jenis = "data_tambahan") =>
  r.post(`/api/permohonan/${id}/dokumen`, { headers: ASAL, multipart: { jenis, berkas: { name: nama, mimeType: "application/pdf", buffer: Buffer.from(`%PDF-1.4\n${nama} ${idBaru()}\n%%EOF`) } } });
const ubahStatus = async (r: APIRequestContext, id: string, langkah: object[]) => {
  for (const l of langkah) { const j = await kirim(r, `/api/permohonan/${id}/status`, l); expect(j.status(), await j.text()).toBe(200); }
};
async function berkasDiminta(ctx: Parameters<typeof masuk>[0], r: APIRequestContext, lain: Record<string, unknown>) {
  await masuk(ctx, "tu");
  const b = await daftar(r, lain);
  const p = await db.pengguna.findUniqueOrThrow({ where: { email: "pelaksana1@contoh.go.id" } });
  await db.permohonan.update({ where: { id: b.id }, data: { pelaksana_id: p.id, seksi: p.seksi } });
  await masuk(ctx, "pelaksana1");
  await ubahStatus(r, b.id, [{ dari: "terdaftar", ke: "diterima_pelaksana", tanggal: "2026-08-07" }, { dari: "diterima_pelaksana", ke: "permintaan_data", tanggal: "2026-08-12", nomor: "S-UJI/2026" }]);
  return b;
}

test("importir mendaftar, TU mencocokkan nomor, lalu hanya permohonan perusahaannya yang terlihat", async ({ page, context }) => {
  const acak = idBaru(), email = `d${acak}@perusahaan.contoh`, usaha = `PT Uji ${acak} Contoh`;
  await masuk(context, "tu");
  const milik = await daftar(page.request, { perusahaan: usaha, nomor_identitas: `UJI-${acak}`, nama_barang: "Barang Milik Sendiri" });
  const lama = await daftar(page.request, { perusahaan: `${usaha}, PT`, nama_barang: "Barang Lama Tanpa Nomor" });
  const lain = await daftar(page.request, { perusahaan: usaha, nama_barang: "Barang Yang Tidak Dicentang" });
  await context.clearCookies();
  await page.goto("/masuk");
  await page.getByRole("link", { name: "Daftarkan akun importir" }).click();
  await page.getByLabel("Nama Anda").fill("Wakil Uji");
  await page.getByLabel("Email").fill("orang@contoh.go.id");
  await page.getByLabel("Nama perusahaan").fill(usaha);
  await page.getByLabel("Nomor identitas kepabeanan").fill(`uji ${acak}`);
  await page.getByRole("button", { name: "Kirim kode ke email" }).click();
  await expect(page.getByText("Email dinas tidak dipakai untuk akun importir.")).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Kirim kode ke email" }).click();
  const kode = /Kode pendaftaran Anda: (\d{6})/.exec(await surat(email, /Kode pendaftaran/))![1]!;
  // Kode pendaftaran tidak bisa dipakai untuk masuk, dan belum ada akun sebelum disetujui.
  expect((await kirim(page.request, "/api/masuk/selesai", { email, kode })).status()).toBe(401);
  await page.getByLabel("Kode pendaftaran").fill(kode);
  await page.getByRole("button", { name: "Kirim pengajuan" }).click();
  await expect(page.getByRole("heading", { name: "Pengajuan terkirim" })).toBeVisible();
  expect(await db.pengguna.count({ where: { email } })).toBe(0);

  await masuk(context, "tu");
  await page.goto("/importir");
  await page.getByRole("link", { name: usaha }).click();
  await expect(page.getByText(`ID Nadine ${milik.id_nadine}`)).toBeVisible();
  await page.getByLabel(lama.id_nadine).check();
  await page.getByRole("button", { name: "Aktifkan akun" }).click();
  await expect(page.getByText("Nyatakan bahwa nomor identitasnya sudah Anda cocokkan.")).toBeVisible();
  await page.getByLabel("sudah saya cocokkan").check();
  await page.getByRole("button", { name: "Aktifkan akun" }).click();
  await expect(page.getByText("Nyatakan bahwa hubungan orang ini")).toBeVisible();
  await page.getByLabel("terbukti mewakili").check();
  await page.getByRole("button", { name: "Aktifkan akun" }).click();
  await expect(page.getByText("Akun aktif. Pemohon diberi tahu lewat email.")).toBeVisible();
  await surat(email, /Akun HARMONI Anda sudah aktif/);

  await context.clearCookies();
  await page.goto("/masuk");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Kirim kode masuk" }).click();
  await page.getByLabel("Kode masuk").fill(/Kode masuk Anda: (\d{6})/.exec(await surat(email, /Kode masuk Anda/))![1]!);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL(/\/saya$/);
  await expect(page.locator(".daftar a")).toHaveCount(2);
  for (const n of ["Barang Milik Sendiri", "Barang Lama Tanpa Nomor"]) await expect(page.getByText(n)).toBeVisible();
  // Permohonan baru dengan nomor yang sama langsung terlihat. Perbaikan nomor memutus tautannya.
  await masuk(context, "tu");
  await page.request.fetch(`/api/permohonan/${milik.id}`, { method: "PUT", headers: ASAL, data: { id_nadine: milik.id_nadine, perusahaan: usaha, nama_barang: "Barang Milik Sendiri", tanggal_diterima: "2026-08-06", nomor_identitas: "NOMOR-LAIN" } });
  const baru = await daftar(page.request, { perusahaan: usaha, nomor_identitas: `UJI${acak}`, nama_barang: "Barang Baru" });
  await masuk(context, email);
  expect((await page.request.get(`/saya/${milik.id}`)).status()).toBe(404);
  expect((await page.request.get(`/saya/${lain.id}`)).status()).toBe(404);
  expect((await page.request.get(`/saya/${baru.id}`)).status()).toBe(200);
});

test("dua perusahaan tidak bisa saling melihat, dan halaman pegawai tertutup", async ({ page, context }) => {
  const [a, b] = [await berkasId("90001234"), await berkasId("90001244")];
  for (const [akun, punya, asing] of [[SATU, a, b], [DUA, b, a]] as const) {
    await masuk(context, akun);
    const isi = await (await page.request.get("/saya")).text();
    expect(isi).toContain(akun === SATU ? "90001234" : "90001244");
    expect(isi).not.toContain(akun === SATU ? "90001244" : "90001234");
    expect((await page.request.get(`/saya/${punya}`)).status()).toBe(200);
    expect((await page.request.get(`/saya/${asing}`)).status()).toBe(404);
    expect((await unggah(page.request, asing, "asing.pdf")).status()).toBe(404);
    for (const h of [`/permohonan/${punya}`, "/cari", "/dasbor", "/berkas", "/tiket", "/faq/kelola", "/importir", "/pengaturan"]) expect((await page.request.get(h)).status(), h).toBe(403);
    expect((await kirim(page.request, "/api/cari", { q: "9000" })).status()).toBe(403);
    // Nama analis dan hitungan hari tidak dikirim ke importir.
    const rinci = await (await page.request.get(`/saya/${punya}`)).text();
    for (const t of ["Analis Contoh", "hari kerja", "Kadar lemak nabati"]) expect(rinci).not.toContain(t);
  }
});

test("importir hanya mengunggah saat data diminta, dan hanya mengunduh PKSI serta unggahannya", async ({ page, context }) => {
  const b = await berkasDiminta(context, page.request, { perusahaan: "PT Tekstil Contoh Raya", nomor_identitas: "CTH-0002" });
  const shpib = (await (await unggah(page.request, b.id, "shpib.pdf", "shpib")).json()).id;
  const pksi = (await (await unggah(page.request, b.id, "pksi.pdf", "pksi")).json()).id;
  await db.dokumen.updateMany({ where: { id: { in: [shpib, pksi] } }, data: { status_pindai: "bersih" } });
  await masuk(context, DUA);
  await page.goto(`/saya/${b.id}`);
  await page.getByRole("button", { name: "Unggah data tambahan" }).click();
  await page.getByLabel("Berkas").setInputFiles({ name: "brosur-contoh.pdf", mimeType: "application/pdf", buffer: Buffer.from(`%PDF-1.4\n${b.id_nadine}\n%%EOF`) });
  await page.locator("dialog").getByRole("button", { name: "Unggah data tambahan" }).click();
  await expect(page.getByRole("link", { name: "brosur-contoh.pdf" })).toBeVisible();
  const d = await db.dokumen.findFirstOrThrow({ where: { permohonan_id: b.id, jenis: "data_tambahan" } });
  expect(d.dicatat_di_nadine).toBe(false);
  expect(await db.notifikasi.count({ where: { permohonan_id: b.id, judul: "Data tambahan", pengguna: { email: "pelaksana1@contoh.go.id" } } })).toBe(1);
  expect((await db.permohonan.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("permintaan_data");
  expect((await page.request.get(`/api/dokumen/${d.id}`)).status()).toBe(200);
  // PKSI belum terbit, dan SHPIB tidak pernah terbuka untuk importir.
  for (const x of [shpib, pksi]) expect((await page.request.get(`/api/dokumen/${x}`)).status()).toBe(404);
  await masuk(context, SATU);
  expect((await page.request.get(`/api/dokumen/${d.id}`)).status()).toBe(404);

  await expect.poll(async () => (await db.dokumen.findUniqueOrThrow({ where: { id: d.id } })).status_pindai, { timeout: 30_000 }).toBe("bersih");
  await masuk(context, "tu");
  await page.goto("/importir");
  await page.locator("tr").filter({ hasText: b.id_nadine }).getByRole("button", { name: "Sudah dicatat" }).click();
  await expect(page.getByText("Dokumen ditandai sudah dicatat di Nadine.")).toBeVisible();
  await masuk(context, DUA);
  expect((await kirim(page.request, `/api/dokumen/${d.id}/batalkan`)).status()).toBe(403);

  await masuk(context, "pelaksana1");
  await ubahStatus(page.request, b.id, [{ dari: "permintaan_data", ke: "pemeriksaan_awal", tanggal: "2026-08-20" }]);
  await masuk(context, DUA);
  expect((await unggah(page.request, b.id, "terlambat.pdf")).status()).toBe(409);
  await page.goto(`/saya/${b.id}`);
  await expect(page.getByRole("heading", { name: "Garis jejak" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unggah data tambahan" })).toHaveCount(0);
  await masuk(context, "pelaksana1");
  await ubahStatus(page.request, b.id, [
    { dari: "pemeriksaan_awal", ke: "penyusunan_kajian", tanggal: "2026-08-21" }, { dari: "penyusunan_kajian", ke: "reviu", tanggal: "2026-08-24" },
    { dari: "reviu", ke: "persetujuan_direktur", tanggal: "2026-08-26" }, { dari: "persetujuan_direktur", ke: "terbit", tanggal: "2026-08-27", nomor: `PKSI-${b.id_nadine}`, pos_tetap: "54075200" },
  ]);
  // Yang diunggah sebelum terbit bisa saja masih konsep, jadi baru terbuka setelah analis menyatakannya resmi.
  await masuk(context, DUA);
  expect((await page.request.get(`/api/dokumen/${pksi}`)).status()).toBe(404);
  await masuk(context, "pelaksana1");
  await page.goto(`/permohonan/${b.id}`);
  await page.getByRole("button", { name: "Buka untuk pemohon, pksi.pdf" }).click();
  await page.locator("dialog").getByRole("button", { name: "Buka untuk pemohon" }).click();
  await expect(page.getByText("Berkas sekarang bisa dibuka pemohon.")).toBeVisible();
  await masuk(context, DUA);
  expect((await page.request.get(`/api/dokumen/${pksi}`)).status()).toBe(200);
  expect((await page.request.get(`/api/dokumen/${shpib}`)).status()).toBe(404);
  // Setiap perubahan tahap menjadi satu notifikasi untuk akun importir, dengan tautan ke halamannya sendiri.
  const kabar = await db.notifikasi.findMany({ where: { permohonan_id: b.id, kanal: "push", pengguna: { email: DUA } } });
  expect(kabar.length).toBeGreaterThanOrEqual(4);
  expect(kabar.every((n) => n.tautan === `/saya/${b.id}`)).toBe(true);
});

test("akun importir yang dinonaktifkan langsung keluar, dan tidak bisa diubah menjadi pegawai", async ({ page, context }) => {
  const u = await db.pengguna.create({ data: { nama: "Uji Nonaktif", email: `n${idBaru()}@perusahaan.contoh`, peran: "importir", perusahaan: { create: { nama: "PT Uji Nonaktif", nomor_identitas: `N${idBaru()}` } } } });
  await masuk(context, "admin");
  expect((await kirim(page.request, `/api/pengguna/${u.id}`, { nama: u.nama, email: u.email, peran: "admin", aktif: true }, "PUT")).status()).toBe(404);
  await masuk(context, u.email);
  const kue = await context.cookies();
  expect((await page.request.get("/saya")).status()).toBe(200);
  await masuk(context, "pelaksana1");
  expect((await kirim(page.request, `/api/importir/akun/${u.id}`, { aktif: false }, "PUT")).status()).toBe(403);
  await masuk(context, "tu");
  expect((await kirim(page.request, `/api/importir/akun/${u.id}`, { aktif: false }, "PUT")).status()).toBe(200);
  await context.clearCookies();
  await context.addCookies(kue);
  await page.goto("/saya");
  await expect(page).toHaveURL(/masuk/);
  await expect(db.pengguna.create({ data: { nama: "Tanpa perusahaan", email: `t${idBaru()}@perusahaan.contoh`, peran: "importir" } })).rejects.toThrow();
});

test("Telegram: mati sejak awal, dan pesannya hanya kalimat umum setelah dinyalakan", async ({ page, context }) => {
  await masuk(context, "pelaksana1");
  await page.goto("/akun");
  await expect(page.getByRole("heading", { name: "Telegram" })).toHaveCount(0);
  expect((await kirim(page.request, "/api/telegram")).status()).toBe(409);

  const masukan: object[] = [], keluaran: { chat_id: string; text: string }[] = [];
  const bot = createServer((q, r) => {
    let s = "";
    q.on("data", (c) => { s += c; }).on("end", () => {
      const isi = JSON.parse(s || "{}");
      if (q.url?.endsWith("/sendMessage")) keluaran.push(isi);
      const result = q.url?.endsWith("/getUpdates") ? masukan.splice(0) : {};
      setTimeout(() => r.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ ok: true, result })), 200);
    });
  });
  await new Promise<void>((s) => bot.listen(PORT_BOT, "127.0.0.1", s));
  const atur = (telegram: boolean) => kirim(page.request, "/api/pengaturan", { kunci: "notifikasi", berlaku_mulai: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date()), dasar_tertulis: "Uji Telegram", nilai: { push: true, email: true, telegram, tunda_detik: 0 } });
  try {
    await masuk(context, "admin");
    expect((await atur(true)).status()).toBe(200);
    const b = await berkasDiminta(context, page.request, { perusahaan: "PT Rasa Nusantara Contoh", nomor_identitas: "CTH-0001", nama_barang: "Barang Rahasia Telegram" });
    await masuk(context, SATU);
    await page.goto("/akun");
    await page.getByRole("button", { name: "Hubungkan Telegram" }).click();
    const kode = new URL((await page.getByRole("link", { name: "Buka Telegram" }).getAttribute("href"))!).searchParams.get("start");
    masukan.push({ update_id: 1, message: { text: `/start ${kode}`, chat: { id: 777, type: "private" } } }, { update_id: 2, message: { text: `/start ${kode}`, chat: { id: 888, type: "private" } } });
    await expect.poll(() => keluaran.length, { timeout: 35_000 }).toBe(2);
    expect(keluaran.map((k) => [k.chat_id, /terhubung ke HARMONI/.test(k.text)])).toEqual([["777", true], ["888", false]]);
    await page.getByRole("button", { name: "Periksa sambungan" }).click();
    await expect(page.getByRole("button", { name: "Putuskan Telegram" })).toBeVisible();
    await masuk(context, "pelaksana1");
    await ubahStatus(page.request, b.id, [{ dari: "permintaan_data", ke: "pemeriksaan_awal", tanggal: "2026-08-20" }]);
    await expect.poll(() => keluaran.length, { timeout: 20_000 }).toBe(3);
    expect(keluaran[2]).toEqual({ chat_id: "777", text: `Perubahan status\nAda perubahan status pada permohonan ${b.id_nadine}. Buka HARMONI untuk melihatnya.` });
    masukan.push({ update_id: 3, message: { text: "/stop", chat: { id: 777, type: "private" } } });
    await expect.poll(() => db.telegram.count({ where: { chat_id: { not: null } } }), { timeout: 10_000 }).toBe(0);
  } finally {
    await masuk(context, "admin");
    await atur(false);
    bot.closeAllConnections();
    bot.close();
  }
});
