import { expect, test, type APIRequestContext, type BrowserContext } from "@playwright/test";
import { ASAL, daftar, db, idBaru, kirim, masuk } from "./bantu";
import { DOCX, docx } from "./berkas-contoh";

const pindah = async (r: APIRequestContext, id: string, langkah: Record<string, unknown>[]) => {
  for (const l of langkah) { const j = await kirim(r, `/api/permohonan/${id}/status`, l); expect(j.status(), await j.text()).toBe(200); }
};
async function dipegang(ctx: BrowserContext, r: APIRequestContext, lain: Record<string, unknown> = {}) {
  await masuk(ctx, "tu");
  const b = await daftar(r, lain), p = await db.pengguna.findUniqueOrThrow({ where: { email: "pelaksana1@contoh.go.id" } });
  await db.permohonan.update({ where: { id: b.id }, data: { pelaksana_id: p.id, seksi: p.seksi } });
  await masuk(ctx, "pelaksana1");
  await pindah(r, b.id, [{ dari: "terdaftar", ke: "diterima_pelaksana", tanggal: "2026-08-07" }, { dari: "diterima_pelaksana", ke: "pemeriksaan_awal", tanggal: "2026-08-10" }]);
  return b;
}
const sampaiTerbit = (nomor: string, pos_tetap = "19019099") => [
  { dari: "pemeriksaan_awal", ke: "penyusunan_kajian", tanggal: "2026-08-21" }, { dari: "penyusunan_kajian", ke: "reviu", tanggal: "2026-08-24" },
  { dari: "reviu", ke: "persetujuan_direktur", tanggal: "2026-08-25" }, { dari: "persetujuan_direktur", ke: "terbit", tanggal: "2026-08-26", nomor, pos_tetap },
];
const unggah = async (r: APIRequestContext, alamat: string, nama: string, baris: string[], lain: Record<string, string> = {}) => {
  const j = await r.post(alamat, { headers: { origin: ASAL }, multipart: { berkas: { name: nama, mimeType: DOCX, buffer: docx(baris) }, ...lain } });
  expect(j.status(), await j.text()).toBe(200);
  return (await j.json()) as { id: string; kajian_id: string };
};

test("konsep PKSI tidak pernah terbuka untuk pihak luar saat permohonannya ditolak", async ({ page, context }) => {
  const r = page.request, b = await dipegang(context, r, { perusahaan: "PT Tekstil Contoh Raya", nomor_identitas: "CTH-0002" });
  const konsep = await unggah(r, `/api/permohonan/${b.id}/dokumen`, "konsep.docx", [`Konsep ${b.id_nadine}`], { jenis: "pksi" });
  await pindah(r, b.id, [...sampaiTerbit("").slice(0, 3), { dari: "persetujuan_direktur", ke: "ditolak", tanggal: "2026-08-26", nomor: "S-TOLAK/2026", alasan: "Contoh alasan" }]);
  const surat = await unggah(r, `/api/permohonan/${b.id}/dokumen`, "penolakan.docx", [`Penolakan ${b.id_nadine}`], { jenis: "surat_penolakan" });
  await db.dokumen.updateMany({ where: { id: { in: [konsep.id, surat.id] } }, data: { status_pindai: "bersih" } });
  expect((await kirim(r, `/api/dokumen/${konsep.id}/buka`)).status(), "konsep PKSI tidak bisa dibuka pada penolakan").toBe(409);
  for (const [akun, terbuka] of [["importir2@perusahaan.contoh", 200], ["ptsp", 403]] as const) {
    await masuk(context, akun);
    expect([403, 404], akun).toContain((await r.get(`/api/dokumen/${konsep.id}`)).status());
    // Unduhan untuk PTSP tertutup sejak awal, sampai admin membukanya.
    expect((await r.get(`/api/dokumen/${surat.id}`)).status(), akun).toBe(terbuka);
  }
});

test("Kasi memindahkan berkas ke seksi lain, dan TU tidak bisa menggesernya setelah dibagikan", async ({ page, context }) => {
  const b = await dipegang(context, page.request);
  await masuk(context, "tu");
  await page.goto(`/permohonan/${b.id}/perbaiki`);
  await expect(page.getByText("Hanya Kasi yang bisa memindahkannya")).toBeVisible();
  expect((await kirim(page.request, `/api/permohonan/${b.id}`, { id_nadine: b.id_nadine, perusahaan: "PT Uji Contoh", nama_barang: "Barang Uji Contoh", tanggal_diterima: "2026-08-06", seksi: "Seksi Contoh II" }, "PUT")).status()).toBe(409);
  await masuk(context, "kasi2");
  expect((await kirim(page.request, `/api/permohonan/${b.id}/seksi`, { seksi: "Seksi Contoh I", alasan: "x" })).status(), "bukan seksinya").toBe(403);
  await masuk(context, "kasi1");
  await page.goto(`/permohonan/${b.id}`);
  await page.getByRole("button", { name: "Pindahkan ke seksi lain" }).click();
  await page.getByLabel("Seksi tujuan").selectOption("Seksi Contoh II");
  await page.getByLabel("Alasan").fill("Barangnya termasuk bab seksi itu.");
  await page.getByRole("button", { name: "Pindahkan berkas" }).click();
  await expect(page).toHaveURL(/\/berkas$/);
  expect(await db.permohonan.findUniqueOrThrow({ where: { id: b.id }, select: { seksi: true, pelaksana_id: true } })).toEqual({ seksi: "Seksi Contoh II", pelaksana_id: null });
  expect(await db.notifikasi.count({ where: { permohonan_id: b.id, judul: "Berkas dipindahkan" } })).toBeGreaterThanOrEqual(2);
  // Formulir TU yang dibuka sebelum pemindahan tidak mengembalikan seksinya.
  await masuk(context, "tu");
  const lama = await kirim(page.request, `/api/permohonan/${b.id}`, { id_nadine: b.id_nadine, perusahaan: "PT Uji Contoh", nama_barang: "Barang Uji Contoh", tanggal_diterima: "2026-08-06", seksi: "Seksi Contoh I", seksi_semula: "Seksi Contoh I" }, "PUT");
  expect(lama.status()).toBe(409);
  await page.goto(`/permohonan/${b.id}/perbaiki`);
  await page.getByLabel("Merek dan tipe atau model").fill("Merek Contoh");
  await page.getByRole("button", { name: "Simpan perbaikan" }).click();
  await expect(page.getByText("Perbaikan tersimpan.")).toBeVisible();
  expect((await db.permohonan.findUniqueOrThrow({ where: { id: b.id } })).seksi).toBe("Seksi Contoh II");
});

test("lembar arsip menjadi Diganti setelah peninjauannya terbit, dan nomor PKSI tidak bisa kembar", async ({ page, context }) => {
  const r = page.request, u = idBaru(), lama = `KEP-${u}/BC/2025`, baru = `KEP-${u}/BC/2026`;
  const b = await dipegang(context, r, { jenis: "peninjauan", nomor_pksi_asal: ` kep-${u}/bc/2025 ` });
  const { id } = await (await kirim(r, "/api/pustaka", { nama_barang: `Barang Ditinjau ${u}`, nomor_pksi: lama, tanggal_pksi: "2025-03-01", pos_tarif: "19019099" })).json();
  await page.goto(`/pustaka/${id}`);
  await expect(page.getByText("Berlaku", { exact: true }).first()).toBeVisible();
  await pindah(r, b.id, sampaiTerbit(baru.toLowerCase()));
  await page.reload();
  await expect(page.getByText("PKSI ini diganti oleh hasil peninjauan")).toBeVisible();
  await expect(page.getByRole("link", { name: baru })).toBeVisible();
  const lain = await dipegang(context, r);
  await pindah(r, lain.id, sampaiTerbit("").slice(0, 3));
  const j = await kirim(r, `/api/permohonan/${lain.id}/status`, sampaiTerbit(baru)[3]);
  expect([j.status(), (await j.json()).galat]).toEqual([409, expect.stringContaining(b.id_nadine)]);
  // Diurungkan, jadi yang lama berlaku lagi.
  expect((await kirim(r, `/api/permohonan/${b.id}/urungkan`, { dari: "terbit" })).status()).toBe(200);
  await page.reload();
  await expect(page.getByText("Berlaku", { exact: true }).first()).toBeVisible();
});

test("data PKSI diperbaiki beserta tanggal dan posnya, dan urutannya tetap dijaga", async ({ page, context }) => {
  const r = page.request, b = await dipegang(context, r), nomor = `PKSI-${b.id_nadine}`;
  await pindah(r, b.id, sampaiTerbit(nomor));
  await page.goto(`/permohonan/${b.id}`);
  await page.getByRole("button", { name: `Perbaiki data PKSI, ${nomor}` }).click();
  await page.getByLabel("Tanggal PKSI").fill("2026-08-20");
  await page.getByRole("button", { name: "Simpan data PKSI" }).click();
  await expect(page.locator("#tanggal-galat")).toBeVisible();
  await page.getByLabel("Tanggal PKSI").fill("2026-08-27");
  await page.getByLabel("Pos tarif penetapan").fill("2106.90.99");
  await page.getByRole("button", { name: "Simpan data PKSI" }).click();
  await expect(page.getByText(`PKSI nomor ${nomor}, pos tarif 2106.90.99.`)).toBeVisible();
  expect((await db.riwayat_status.findFirstOrThrow({ where: { permohonan_id: b.id, status: "terbit" } })).tanggal_kejadian.toISOString()).toContain("2026-08-27");
});

test("lembar yang permohonannya dibatalkan bisa dilepaskan, dan jenis berkasnya bisa dibetulkan", async ({ page, context }) => {
  const r = page.request, u = idBaru();
  await masuk(context, "tu");
  const b = await daftar(r, { nama_barang: `Salah Daftar ${u}` });
  await masuk(context, "pelaksana1");
  const { id } = await (await kirim(r, "/api/pustaka", { permohonan_id: b.id })).json();
  await unggah(r, "/api/pustaka/arsip", `jenis-${u}.docx`, [`Catatan ${u}`], { kajian_id: id });
  await masuk(context, "tu");
  expect((await kirim(r, `/api/permohonan/${b.id}/batalkan`, { alasan: "Salah daftar" })).status()).toBe(200);
  await masuk(context, "pelaksana1");
  await page.goto(`/pustaka/${id}`);
  await expect(page.getByText(`Permohonan ${b.id_nadine} sudah dibatalkan`)).toBeVisible();
  await page.getByRole("button", { name: "Lepaskan dari permohonan" }).click();
  await page.locator("dialog").getByRole("button", { name: "Lepaskan dari permohonan" }).click();
  await expect(page.getByText("Lembar dilepaskan dari permohonan.")).toBeVisible();
  await page.getByRole("button", { name: `Ubah jenis, jenis-${u}.docx` }).click();
  await page.getByLabel("Jenis berkas", { exact: true }).selectOption("shpib");
  await page.getByRole("button", { name: "Simpan jenis berkas" }).click();
  await expect(page.getByText("Jenis berkas tersimpan.")).toBeVisible();
  expect((await db.kajian.findUniqueOrThrow({ where: { id }, include: { dokumen: true } })).dokumen[0]!.jenis).toBe("shpib");
});

test("ringkasan diturunkan dari PTSP begitu nama perusahaannya diketahui, dan admin tidak membaca isi kajian lewat log", async ({ page, context }) => {
  const r = page.request, u = idBaru(), usaha = `Sentosa${u}`, nomor = `PKSI-${u}`;
  const b = await dipegang(context, r, { perusahaan: `PT ${usaha} Contoh` });
  await pindah(r, b.id, sampaiTerbit(nomor));
  const { id } = await (await kirim(r, "/api/pustaka", { nama_barang: `Ringkasan ${u}`, titik_kritis: `RahasiaKajian${u}` })).json();
  expect((await kirim(r, `/api/pustaka/${id}/ringkasan`, { jenis_barang: `Minuman ${usaha} Contoh`, pos: "1901", alasan: "Contoh alasan." })).status()).toBe(200);
  const isi = await db.ringkasan.findUniqueOrThrow({ where: { kajian_id: id } });
  await db.ringkasan.update({ where: { id: isi.id }, data: { status: "tayang" } });
  expect((await kirim(r, `/api/pustaka/${id}/tautkan`, { permohonan_id: b.id })).status()).toBe(200);
  const sesudah = await db.ringkasan.findUniqueOrThrow({ where: { kajian_id: id } });
  expect([sesudah.status, sesudah.alasan_kembali]).toEqual(["draf", expect.stringContaining("nama perusahaan")]);
  await masuk(context, "admin");
  const log = await (await r.get("/pengaturan/audit")).text();
  expect(log).toContain("Membuat lembar kajian");
  expect(log).not.toContain(`RahasiaKajian${u}`);
});

test("isian yang belum disimpan tidak hilang tanpa ditanya", async ({ page, context }) => {
  await masuk(context, "pelaksana1");
  await page.goto("/pustaka/baru");
  await page.getByLabel("Nama barang").fill("Belum disimpan");
  const tanya = page.getByRole("alertdialog", { name: "Isian ini belum disimpan" });
  await page.getByRole("button", { name: "Tidak jadi" }).click();
  await tanya.getByRole("button", { name: "Lanjut mengisi" }).click();
  await expect(tanya).toHaveCount(0);
  await expect(page.getByLabel("Nama barang")).toHaveValue("Belum disimpan");
  await page.getByRole("link", { name: "Berkas saya" }).click();
  await expect(page).toHaveURL(/\/pustaka\/baru$/);
  await tanya.getByRole("button", { name: "Buang isian" }).click();
  await expect(page).toHaveURL(/\/berkas$/);
});

test("yang cocok semua katanya tetap ditemukan di antara ratusan yang hanya cocok sebagian", async ({ page, context }) => {
  const p = await masuk(context, "pelaksana1"), u = idBaru(), umum = `umum${u}`, khas = `khas${u}`;
  const lembar = (nama_barang: string, teks_cari: string, hari: number) => ({ nama_barang, teks_cari, dibuat_oleh: p.id, dibuat_pada: new Date(Date.UTC(2020, 0, hari)) });
  await db.kajian.createMany({ data: [lembar(`Dicari ${u}`, `${umum} ${khas}`, 1), ...Array.from({ length: 320 }, (_, i) => lembar(`Lain ${u} ${i}`, umum, 2))] });
  try {
    const j = await (await kirim(page.request, "/api/pustaka/cari", { q: `${umum} ${khas}` })).json();
    expect(j.kajian.map((x: { nama: string }) => x.nama)).toEqual([`Dicari ${u}`]);
  } finally {
    // Ditandai batal supaya tidak memenuhi daftar pada uji lain.
    await db.kajian.updateMany({ where: { nama_barang: { contains: u } }, data: { dibatalkan_pada: new Date() } });
  }
});

test("berkas PKSI kembali menjadi konsep saat terbitnya diurungkan, dan peninjauan mengikuti nomor yang dibetulkan", async ({ page, context }) => {
  const r = page.request, b = await dipegang(context, r, { perusahaan: "PT Tekstil Contoh Raya", nomor_identitas: "CTH-0002" }), salah = `KEP-S${b.id_nadine}`, benar = `KEP-B${b.id_nadine}`;
  await pindah(r, b.id, sampaiTerbit(salah));
  const { id } = await unggah(r, `/api/permohonan/${b.id}/dokumen`, "pksi.docx", [`PKSI ${b.id_nadine}`], { jenis: "pksi" });
  await db.dokumen.update({ where: { id }, data: { status_pindai: "bersih" } });
  const lihat = async () => { await masuk(context, "importir2@perusahaan.contoh"); const kode = (await r.get(`/api/dokumen/${id}`)).status(); await masuk(context, "pelaksana1"); return kode; };
  expect(await lihat()).toBe(200);
  expect((await kirim(r, `/api/permohonan/${b.id}/urungkan`, { dari: "terbit" })).status()).toBe(200);
  await pindah(r, b.id, sampaiTerbit(salah).slice(3));
  expect(await lihat(), "tidak terbuka sendiri lagi").toBe(404);
  await page.goto("/berkas");
  await expect(page.locator("section").filter({ hasText: "belum terbuka untuk pemohon" }).getByText(b.id_nadine, { exact: true })).toBeVisible();
  const tinjau = await dipegang(context, r, { jenis: "peninjauan", nomor_pksi_asal: salah }), asal = async () => (await db.permohonan.findUniqueOrThrow({ where: { id: tinjau.id } })).asal_id;
  expect(await asal()).toBe(b.id);
  const riwayat = await db.riwayat_status.findFirstOrThrow({ where: { permohonan_id: b.id, status: "terbit", dibatalkan_pada: null } });
  expect((await kirim(r, `/api/permohonan/${b.id}/nomor`, { riwayat_id: riwayat.id, nomor: benar }, "PUT")).status()).toBe(200);
  expect(await asal(), "nomor yang ditinjau bukan lagi nomor berkas ini").toBeNull();
});
