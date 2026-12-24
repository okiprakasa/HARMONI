import { expect, test, type APIRequestContext, type BrowserContext } from "@playwright/test";
import { dekripsi } from "@/lib/kripto";
import { isi, keDate } from "@/lib/waktu";
import { berkasId, daftar, db, idBaru, kirim, masuk, surat, suratLama } from "./bantu";
import { ALAMAT } from "./lingkungan.mjs";

const ASAL = { origin: ALAMAT };
const pdf = (nama: string) => ({ name: nama, mimeType: "application/pdf", buffer: Buffer.from(`%PDF-1.4\n${nama} ${idBaru()}\n%%EOF`) });
const hariIni = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
async function dipegang(ctx: BrowserContext, r: APIRequestContext, lain: Record<string, unknown> = {}) {
  await masuk(ctx, "tu");
  const b = await daftar(r, lain);
  const p = await db.pengguna.findUniqueOrThrow({ where: { email: "pelaksana1@contoh.go.id" } });
  await db.permohonan.update({ where: { id: b.id }, data: { pelaksana_id: p.id, seksi: p.seksi } });
  await masuk(ctx, "pelaksana1");
  return b;
}
const pindah = (r: APIRequestContext, id: string, dari: string, ke: string, tanggal: string, lain = {}) => kirim(r, `/api/permohonan/${id}/status`, { dari, ke, tanggal, ...lain });
const lancar = async (r: APIRequestContext, id: string, langkah: [string, string, string, object?][]) => {
  for (const [dari, ke, t, lain] of langkah) { const j = await pindah(r, id, dari, ke, t, lain); expect(j.status(), await j.text()).toBe(200); }
};

test("permintaan data yang terbuka ikut ditutup saat kajian disusun, dan pengembalian wajib beralasan", async ({ page, context }) => {
  const b = await dipegang(context, page.request), r = page.request;
  await lancar(r, b.id, [["terdaftar", "diterima_pelaksana", "2026-08-07"], ["diterima_pelaksana", "permintaan_data", "2026-08-12", { nomor: "S-A/2026" }], ["permintaan_data", "pemeriksaan_awal", "2026-08-20"], ["pemeriksaan_awal", "penyusunan_kajian", "2026-08-21"], ["penyusunan_kajian", "reviu", "2026-08-24"]]);
  expect(await db.permintaan_data.count({ where: { permohonan_id: b.id, tanggal_lengkap: null } })).toBe(0);
  expect(await db.notifikasi.count({ where: { permohonan_id: b.id, judul: "Berkas perlu direviu", pengguna: { peran: "kasi" } } })).toBe(1);
  await masuk(context, "kasi1");
  const tolak = await pindah(r, b.id, "reviu", "penyusunan_kajian", "2026-08-25");
  expect([tolak.status(), (await tolak.json()).kolom]).toEqual([422, "catatan"]);
  await page.goto(`/permohonan/${b.id}`);
  await page.getByRole("button", { name: /Kembalikan/ }).click();
  await page.locator("dialog").getByRole("button", { name: "Simpan status" }).click();
  await expect(page.getByLabel("Yang perlu diperbaiki")).toBeFocused();
  await page.getByLabel("Yang perlu diperbaiki").fill("Lengkapi pertimbangan pos yang tidak dipilih.");
  await page.locator("dialog").getByRole("button", { name: "Simpan status" }).click();
  await expect(page.getByText("Status tersimpan: Penyusunan kajian.")).toBeVisible();
});

test("penolakan dicatat langsung dari pemeriksaan awal, wajib beralasan, dan bisa diurungkan", async ({ page, context }) => {
  const b = await dipegang(context, page.request), r = page.request, dialog = page.locator("dialog");
  await lancar(r, b.id, [["terdaftar", "diterima_pelaksana", "2026-08-07"], ["diterima_pelaksana", "pemeriksaan_awal", "2026-08-10"]]);
  await page.goto(`/permohonan/${b.id}`);
  await page.getByRole("button", { name: "Catat penolakan" }).click();
  await dialog.getByLabel("Nomor surat penolakan").fill("S-TOLAK-1/2026");
  await dialog.getByLabel("Tanggal surat penolakan").fill("2026-08-14");
  await dialog.getByRole("button", { name: "Simpan status" }).click();
  await expect(dialog.getByText("Alasan penolakan belum diisi.")).toBeVisible();
  await dialog.getByLabel("Alasan penolakan").fill("Contoh alasan penolakan.");
  await dialog.getByRole("button", { name: "Simpan status" }).click();
  await expect(page.getByText("Status tersimpan: Ditolak.")).toBeVisible();
  expect(await db.permohonan.findUniqueOrThrow({ where: { id: b.id }, select: { status: true, nomor_tolak: true, alasan_tolak: true } })).toEqual({ status: "ditolak", nomor_tolak: "S-TOLAK-1/2026", alasan_tolak: "Contoh alasan penolakan." });
  await page.getByRole("button", { name: "Urungkan", exact: true }).click();
  await expect(page.getByText("Status kembali ke: Pemeriksaan awal.")).toBeVisible();
  expect((await db.permohonan.findUniqueOrThrow({ where: { id: b.id } })).nomor_tolak).toBeNull();
  // Selama uji lab berjalan, hasilnya dicatat lebih dulu.
  await lancar(r, b.id, [["pemeriksaan_awal", "uji_lab", "2026-08-14", { nomor: "ND-TL/2026" }]]);
  expect((await pindah(r, b.id, "uji_lab", "ditolak", "2026-08-15", { nomor: "S-TOLAK-2/2026", alasan: "Contoh" })).status()).toBe(422);
});

test("PKSI tidak bisa terbit selama hasil lab belum dicatat", async ({ page, context }) => {
  const b = await dipegang(context, page.request), r = page.request;
  await lancar(r, b.id, [["terdaftar", "diterima_pelaksana", "2026-08-07"], ["diterima_pelaksana", "pemeriksaan_awal", "2026-08-10"], ["pemeriksaan_awal", "penyusunan_kajian", "2026-08-21"], ["penyusunan_kajian", "reviu", "2026-08-24"], ["reviu", "persetujuan_direktur", "2026-08-25"]]);
  const { id: riwayat_id } = await db.riwayat_status.findFirstOrThrow({ where: { permohonan_id: b.id }, orderBy: { urutan: "desc" } });
  await db.uji_lab.create({ data: { permohonan_id: b.id, riwayat_id, nomor_nd: "ND-T/2026", tanggal_nd: keDate("2026-08-11") } });
  const j = await pindah(r, b.id, "persetujuan_direktur", "terbit", "2026-08-26", { nomor: "PKSI-T", pos_tetap: "19019099" });
  expect([j.status(), (await j.json()).galat]).toEqual([422, "Hasil uji lab belum dicatat. Kembalikan ke penyusunan kajian, lalu catat hasil labnya."]);
});

test("hari libur baru menggeser batas yang masih berjalan, dan kembali saat dihapus", async ({ page, context }) => {
  const b = await dipegang(context, page.request, { tanggal_diterima: hariIni() });
  await lancar(page.request, b.id, [["terdaftar", "diterima_pelaksana", hariIni()], ["diterima_pelaksana", "permintaan_data", hariIni(), { nomor: "S-L/2026" }]]);
  const batas = async () => isi((await db.permintaan_data.findFirstOrThrow({ where: { permohonan_id: b.id } })).batas);
  const semula = await batas();
  await masuk(context, "admin");
  const tambah = await kirim(page.request, "/api/libur", { daftar: `${semula} Libur Uji`, jenis: "nasional" });
  expect(tambah.status(), await tambah.text()).toBe(200);
  try {
    expect(await batas() > semula).toBe(true);
    expect((await kirim(page.request, "/api/libur", { daftar: "bukan tanggal", jenis: "nasional" })).status()).toBe(422);
  } finally {
    expect((await kirim(page.request, "/api/libur", { tanggal: semula }, "DELETE")).status()).toBe(200);
  }
  expect(await batas()).toBe(semula);
});

test("kode masuk hanya berlaku di peramban yang memintanya, dan tidak bisa dihabiskan orang lain", async ({ request, playwright }) => {
  const email = `kode${idBaru()}@contoh.go.id`;
  await db.pengguna.create({ data: { nama: "Pegawai Kode Contoh", email, peran: "ptsp" } });
  const lama = await suratLama(email);
  await kirim(request, "/api/masuk/mulai", { email });
  const kode = /Kode masuk Anda: (\d{6})/.exec(await surat(email, /Kode masuk Anda/, lama))![1]!;
  const lain = await playwright.request.newContext({ baseURL: ALAMAT });
  for (let i = 0; i < 7; i++) expect((await kirim(lain, "/api/masuk/selesai", { email, kode })).status()).toBe(401);
  expect((await kirim(request, "/api/masuk/selesai", { email, kode })).status()).toBe(200);
  await lain.dispose();
});

test("kiriman raksasa ditolak sebelum dibaca seluruhnya", async ({ page, context, request }) => {
  expect((await kirim(request, "/api/lacak", { id_nadine: "9".repeat(20_000), kode: "x" })).status()).toBe(413);
  await masuk(context, "tu");
  expect((await kirim(page.request, "/api/cari", { q: "a".repeat(400_000) })).status()).toBe(413);
  expect((await kirim(page.request, "/api/cari", { q: "contoh" })).status()).toBe(200);
});

test("email pemohon yang diperbaiki mendapat kode baru, dan kode lama mati", async ({ page, context }) => {
  await masuk(context, "tu");
  const email = `benar${idBaru()}@perusahaan.contoh`;
  const b = await daftar(page.request, { email: `salah${idBaru()}@perusahaan.contoh` });
  const j = await kirim(page.request, `/api/permohonan/${b.id}`, { id_nadine: b.id_nadine, perusahaan: "PT Uji Contoh", nama_barang: "Barang Uji Contoh", tanggal_diterima: "2026-08-06", email }, "PUT");
  const { kode } = await j.json();
  expect(await surat(email, /Nomor lacak/)).toContain(kode);
  expect((await kirim(page.request, "/api/lacak", { id_nadine: b.id_nadine, kode: b.kode })).status()).toBe(404);
  expect((await kirim(page.request, "/api/lacak", { id_nadine: b.id_nadine, kode })).status()).toBe(200);
});

test("nomor PKSI bisa diperbaiki, dan peninjauan tertaut setelah PKSI asalnya tercatat", async ({ page, context }) => {
  const nomor = `PKSI-LAMA-${idBaru()}`;
  const asal = await dipegang(context, page.request);
  await masuk(context, "tu");
  const tinjau = await daftar(page.request, { jenis: "peninjauan", nomor_pksi_asal: nomor });
  const asalTinjauan = async () => (await db.permohonan.findUniqueOrThrow({ where: { id: tinjau.id } })).asal_id;
  expect(await asalTinjauan()).toBeNull();
  await page.goto(`/permohonan/${tinjau.id}`);
  await expect(page.getByText(`${nomor} (belum tercatat di HARMONI)`)).toBeVisible();
  await page.getByRole("button", { name: "Catat hardcopy" }).click();
  await page.getByLabel("Tanggal hardcopy diterima").fill("2026-08-10");
  await page.getByRole("button", { name: "Simpan tanggal hardcopy" }).click();
  await expect(page.getByRole("button", { name: "Ubah tanggal hardcopy" })).toBeVisible();
  await masuk(context, "pelaksana1");
  await lancar(page.request, asal.id, [["terdaftar", "diterima_pelaksana", "2026-08-07"], ["diterima_pelaksana", "pemeriksaan_awal", "2026-08-10"], ["pemeriksaan_awal", "penyusunan_kajian", "2026-08-21"], ["penyusunan_kajian", "reviu", "2026-08-24"], ["reviu", "persetujuan_direktur", "2026-08-25"], ["persetujuan_direktur", "terbit", "2026-08-26", { nomor: `PKSI-SALAH-KETIK-${asal.id_nadine}`, pos_tetap: "19019099" }]]);
  await page.goto(`/permohonan/${asal.id}`);
  await page.getByRole("button", { name: "Perbaiki data PKSI" }).click();
  await page.getByLabel("Nomor PKSI").fill(nomor);
  await page.getByRole("button", { name: "Simpan data PKSI" }).click();
  await expect(page.getByText(`PKSI nomor ${nomor}`)).toBeVisible();
  expect(await asalTinjauan()).toBe(asal.id);
  expect(await db.log_audit.count({ where: { objek_id: asal.id, tindakan: "Memperbaiki nomor surat" } })).toBe(1);
  // Berkas yang sudah terbit tanpa berkas PKSI tetap diingatkan ke pelaksana.
  await page.goto("/berkas");
  await expect(page.locator("section").filter({ hasText: "berkasnya belum terbuka untuk pemohon" }).getByText(asal.id_nadine)).toBeVisible();
});

test("beberapa dokumen terunggah sekaligus", async ({ page, context }) => {
  const b = await dipegang(context, page.request);
  await page.goto(`/permohonan/${b.id}`);
  await page.getByRole("button", { name: "Unggah dokumen" }).click();
  await page.getByLabel("Berkas", { exact: true }).setInputFiles([pdf("satu.pdf"), { ...pdf("dua.pdf"), buffer: Buffer.from("bukan pdf") }, pdf("tiga.pdf")]);
  await page.locator("dialog").getByRole("button", { name: "Unggah dokumen" }).click();
  await expect(page.getByText(/dua\.pdf: Jenis berkas tidak diterima.*1 berkas sebelumnya sudah terunggah/)).toBeVisible();
  expect(await db.dokumen.count({ where: { permohonan_id: b.id } })).toBe(1);
  await page.getByLabel("Berkas", { exact: true }).setInputFiles([pdf("empat.pdf"), pdf("lima.pdf")]);
  await page.locator("dialog").getByRole("button", { name: "Unggah dokumen" }).click();
  await expect(page.locator("dialog")).toBeHidden();
  await expect(page.getByText("lima.pdf")).toBeVisible();
  expect(await db.dokumen.count({ where: { permohonan_id: b.id } })).toBe(3);
});

test("persetujuan FAQ hanya untuk isi yang dibaca, dan pengembalian memberi tahu pengusul", async ({ page, context }) => {
  await masuk(context, "pelaksana1");
  const f = { topik: "Uji", pertanyaan: `Pertanyaan ${idBaru()}`, jawaban: "Jawaban pertama", dasar: "Uji" };
  const { id } = await (await kirim(page.request, "/api/faq", f)).json();
  await masuk(context, "kasi1");
  await page.goto("/faq/kelola");
  const kartu = page.locator("article").filter({ hasText: f.pertanyaan });
  await expect(kartu).toBeVisible();
  await masuk(context, "pelaksana1");
  expect((await kirim(page.request, `/api/faq/${id}`, { ...f, jawaban: "Jawaban diganti diam-diam" }, "PUT")).status()).toBe(200);
  await masuk(context, "kasi1");
  await kartu.getByRole("button", { name: "Setujui dan tampilkan" }).click();
  await expect(page.getByText("Isinya baru saja diubah pengusul.")).toBeVisible();
  await kartu.getByRole("button", { name: "Kembalikan ke pengusul" }).click();
  await page.getByLabel("Yang perlu diperbaiki").fill("Sebutkan pasalnya.");
  await page.locator("dialog").getByRole("button", { name: "Kembalikan ke pengusul" }).click();
  await expect(page.getByText("Alasan dikembalikan: Sebutkan pasalnya.")).toBeVisible();
  // Isi notifikasi disimpan terenkripsi.
  const kabar = await db.notifikasi.findMany({ where: { judul: "Usulan FAQ", pengguna: { email: "pelaksana1@contoh.go.id" } } });
  expect(kabar.some((n) => n.isi === null || dekripsi(n.isi).includes("dikembalikan"))).toBe(true);
  await db.faq.update({ where: { id }, data: { diarsipkan: new Date() } });
});

test("PTSP tidak bisa membuka konsep keputusan sebelum terbit", async ({ page, context }) => {
  const b = await dipegang(context, page.request);
  const u = await page.request.post(`/api/permohonan/${b.id}/dokumen`, { headers: ASAL, multipart: { jenis: "pksi", berkas: pdf("konsep.pdf") } });
  const { id } = await u.json();
  await db.dokumen.update({ where: { id }, data: { status_pindai: "bersih" } });
  await masuk(context, "ptsp");
  expect((await page.request.get(`/api/dokumen/${id}`)).status()).not.toBe(200);
  await page.goto(`/permohonan/${b.id}`);
  await expect(page.getByText("konsep.pdf")).toHaveCount(0);
  expect(await berkasId(b.id_nadine)).toBe(b.id);
});
