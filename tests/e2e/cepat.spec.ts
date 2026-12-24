import { expect, test, type Page } from "@playwright/test";
import { pdf } from "./berkas-contoh";
import { ASAL, daftar, db, idBaru, kirim, masuk } from "./bantu";

/** Susunan layar Nadine dengan isi fiktif. */
const kartu = (hal: string, id: string, nomor = "") => `${nomor} Biasa\n${hal}\nSeksi Contoh I\nID: ${id}\nTagND: Penting\n`;
const tabel = (orang: string) => [
  "Tindak Lanjut Naskah Dinas", "Nama\tKementerian/Lembaga\tTanggal Disposisi\tStatus\tTanggal Aksi", "Direktorat Contoh [BC.99]\t\t05-10-2026 14:03\tDiarsipkan\t06-10-2026 08:03",
  "Seksi Contoh I [BC.9911]\t\t06-10-2026 08:05\tDiarsipkan\t07-10-2026 09:10", `${orang}\t\t\tDiarsipkan\t15-10-2026 19:11`,
].join("\n");
const tempel = async (page: Page, tombol: string, teks: string) => {
  await page.getByRole("button", { name: tombol, exact: true }).last().click();
  await page.getByLabel("Tempel teksnya di sini").fill(teks);
};
const riwayat = async (id: string) => (await db.riwayat_status.findMany({ where: { permohonan_id: id, dibatalkan_pada: null }, orderBy: { urutan: "asc" } })).map((r) => [r.status, r.tanggal_kejadian.toISOString().slice(0, 10)]);

test("TU menempel sekali dari Nadine: pendaftaran, disposisi, dan pelaksana tercatat bersama", async ({ page, context }) => {
  const id = idBaru();
  await masuk(context, "tu");
  await page.goto("/permohonan/baru");
  await tempel(page, "Tempel dari Nadine", `${kartu("Permohonan PKSI PT Tempel Contoh Jaya - Mi Tempel Contoh", id)}${tabel("Analis Contoh Satu")}`);
  await expect(page.getByLabel("ID Nadine permohonan")).toHaveValue(id);
  await expect(page.getByLabel("Nama perusahaan")).toHaveValue("PT Tempel Contoh Jaya");
  await expect(page.getByLabel("Uraian barang")).toHaveValue("Mi Tempel Contoh");
  await expect(page.getByLabel("Tanggal diterima")).toHaveValue("2026-10-05");
  await expect(page.getByLabel("Seksi tujuan")).toHaveValue("Seksi Contoh I");
  await expect(page.getByText("Catat juga disposisinya sampai ke Analis Contoh Satu")).toBeVisible();
  await page.getByRole("button", { name: "Daftarkan permohonan" }).click();
  await expect(page.locator('[data-uji="kode"]')).toBeVisible();
  const b = await db.permohonan.findFirstOrThrow({ where: { id_nadine: id }, include: { pelaksana: true } });
  expect([b.status, b.pelaksana?.nama, b.seksi]).toEqual(["diterima_pelaksana", "Analis Contoh Satu", "Seksi Contoh I"]);
  expect(await riwayat(b.id)).toEqual([["terdaftar", "2026-10-05"], ["dalam_disposisi", "2026-10-06"], ["diterima_pelaksana", "2026-10-07"]]);
  expect(await db.notifikasi.count({ where: { permohonan_id: b.id, pengguna_id: b.pelaksana_id! } })).toBeGreaterThan(0);
});

test("disposisi ditempel pada permohonan yang sudah terdaftar, dan nama tak dikenal tidak ditebak", async ({ page, context }) => {
  await masuk(context, "tu");
  const b = await daftar(page.request, { tanggal_diterima: "2026-10-05" });
  await page.goto(`/permohonan/${b.id}`);
  await page.getByRole("button", { name: "Tempel disposisi Nadine" }).click();
  await tempel(page, "Tempel", tabel("Orang Tidak Terdaftar"));
  await expect(page.getByText("belum punya akun pelaksana")).toBeVisible();
  await tempel(page, "Tempel", tabel("Analis Contoh Dua"));
  await expect(page.getByText("belum punya akun pelaksana")).toHaveCount(0);
  await page.getByRole("button", { name: "Simpan disposisi" }).click();
  await expect(page.getByText("Disposisi tercatat sampai ke Analis Contoh Dua.")).toBeVisible();
  expect((await riwayat(b.id)).map(([s]) => s)).toEqual(["terdaftar", "dalam_disposisi", "diterima_pelaksana"]);
  // Setelah di tangan pelaksana, TU tidak bisa menimpanya, dan peran lain tidak boleh memakainya.
  expect((await kirim(page.request, `/api/permohonan/${b.id}/disposisi`, { tanggal_disposisi: "2026-10-06" })).status()).toBe(409);
  await masuk(context, "kasi1");
  expect((await kirim(page.request, `/api/permohonan/${b.id}/disposisi`, { tanggal_disposisi: "2026-10-06" })).status()).toBe(403);
});

test("jendela di HP bisa ditarik turun, dan isian yang sudah ditempel ditanyakan dulu", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await masuk(context, "tu");
  const b = await daftar(page.request, { tanggal_diterima: "2026-10-05" });
  await page.goto(`/permohonan/${b.id}`);
  const lembar = page.getByRole("dialog", { name: "Tempel disposisi Nadine" }), tanya = page.getByRole("alertdialog", { name: "Isian ini belum disimpan" });
  const tarik = async () => {
    const k = (await lembar.locator(".gagang").boundingBox())!;
    await page.mouse.move(k.x + k.width / 2, k.y + 12);
    await page.mouse.down();
    await page.mouse.move(k.x + k.width / 2, k.y + 200, { steps: 5 });
    await page.mouse.up();
  };
  const buka = async () => {
    await page.getByRole("button", { name: "Tempel disposisi Nadine" }).click();
    await expect(lembar).toBeVisible();
    await lembar.evaluate((d) => Promise.all(d.getAnimations().map((g) => g.finished)));
  };
  await buka();
  await tarik();
  await expect(lembar).toHaveCount(0);
  await buka();
  await tempel(page, "Tempel", tabel("Analis Contoh Dua"));
  await tarik();
  await tanya.getByRole("button", { name: "Lanjut mengisi" }).click();
  await expect(lembar).toBeVisible();
  await page.keyboard.press("Escape");
  await tanya.getByRole("button", { name: "Buang isian" }).click();
  await expect(tanya).toHaveCount(0);
  await expect(lembar).toHaveCount(0);
});

test("pelaksana menempel beberapa naskah sekaligus, lalu memindahkan banyak berkas bersama", async ({ page, context }) => {
  const pelaksana = await db.pengguna.findFirstOrThrow({ where: { email: "pelaksana3@contoh.go.id" } });
  await masuk(context, "tu");
  const tanda = idBaru().slice(-5), nama = ["Keripik", "Saus"].map((n) => `${n} Tempel ${tanda}`), berkas: string[] = [];
  for (const nama_barang of nama) berkas.push((await daftar(page.request, { nama_barang, perusahaan: `PT Banyak ${tanda}`, tanggal_diterima: "2026-10-05", disposisi: { tanggal_disposisi: "2026-10-05", pelaksana_id: pelaksana.id, tanggal_pelaksana: "2026-10-06" } })).id);
  await masuk(context, "pelaksana3");
  await page.goto("/berkas");
  await page.getByRole("button", { name: "Pilih beberapa" }).click();
  for (const n of nama) await page.getByLabel(`Pilih ${n}`).check();
  await page.getByRole("button", { name: "Pindahkan status" }).click();
  await page.getByRole("radio", { name: /^Mulai pemeriksaan awal/ }).check();
  await page.getByLabel("Tanggal kejadian").fill("2026-10-07");
  await page.getByRole("button", { name: "Simpan 2 berkas" }).click();
  await expect(page.getByText("2 berkas tersimpan: Mulai pemeriksaan awal.")).toBeVisible();

  await page.getByRole("button", { name: "Tempel dari Nadine" }).click();
  await tempel(page, "Tempel", nama.map((n, i) => kartu(`Permohonan Pengujian Contoh Barang a.n. PT Banyak ${tanda} - ${n}`, String(90200000 + i), `ND-${i + 1}${tanda}/BC.99/2026`) + `${i + 8} Okt 2026\n`).join(""));
  await expect(page.getByLabel("Nomor ND uji lab")).toHaveCount(2);
  await expect(page.getByLabel("Nomor ND uji lab").first()).toHaveValue(`ND-1${tanda}/BC.99/2026`);
  for (const i of [0, 1]) await page.getByLabel("Tanggal ND uji lab").nth(i).fill("2026-10-08");
  await page.getByRole("button", { name: "Simpan 2 berkas" }).click();
  await expect(page.getByText("2 berkas tersimpan dari Nadine.")).toBeVisible();
  expect(await db.uji_lab.findMany({ where: { permohonan_id: { in: berkas } }, orderBy: { nomor_nd: "asc" }, select: { nomor_nd: true } })).toEqual([{ nomor_nd: `ND-1${tanda}/BC.99/2026` }, { nomor_nd: `ND-2${tanda}/BC.99/2026` }]);
});

/** Halaman yang baru tampil belum tentu sudah menerima. Tandanya: berkas yang melintas ditahan, tidak dibuka peramban. */
const siapMenerima = (page: Page) => page.waitForFunction(() => { const d = new DataTransfer(); d.items.add(new File([], "contoh.pdf")); return !document.body.dispatchEvent(new DragEvent("dragover", { dataTransfer: d, bubbles: true, cancelable: true })); });
/** Menempel tanpa mengeklik tombol apa pun, dan menjatuhkan berkas dari luar peramban. */
const tempelDiLayar = async (page: Page, teks: string) => { await siapMenerima(page); await page.evaluate((t) => { const d = new DataTransfer(); d.setData("text/plain", t); document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); }, teks); };
const seret = async (page: Page, acara: "dragenter" | "drop", nama: string, isi: Buffer) => { await siapMenerima(page); await page.evaluate(([a, n, i]) => { const d = new DataTransfer(); d.items.add(new File([Uint8Array.from(atob(i!), (c) => c.charCodeAt(0))], n!, { type: "application/pdf" })); document.body.dispatchEvent(new DragEvent(a!, { dataTransfer: d, bubbles: true, cancelable: true })); }, [acara, nama, isi.toString("base64")]); };
const milikPelaksana = async (page: Page, isi: Record<string, unknown>) => {
  const pelaksana = await db.pengguna.findFirstOrThrow({ where: { email: "pelaksana3@contoh.go.id" } });
  return daftar(page.request, { tanggal_diterima: "2026-10-05", disposisi: { tanggal_disposisi: "2026-10-05", pelaksana_id: pelaksana.id, tanggal_pelaksana: "2026-10-06" }, ...isi });
};

test("satu halaman Nadine ditempel tanpa mengeklik: yang cocok ringkas, yang lain dilewati", async ({ page, context }) => {
  const t = idBaru().slice(-5);
  await masuk(context, "tu");
  const b = await milikPelaksana(page, { nama_barang: `Kopi Halaman ${t}`, perusahaan: `PT Halaman ${t}` });
  await masuk(context, "pelaksana3");
  await page.goto("/berkas");
  await tempelDiLayar(page, [
    `S-7${t}/BC.99/2026`, "Biasa", "12 Okt", `Permintaan Data Tambahan PKSI a.n. PT Halaman ${t} -- Kopi Halaman ${t}`, "Direktorat Contoh", "ID: 90300001", "TagND:", "K1",
    "UND-9/BC.99/2026", "Segera", "11 Okt", "Undangan Rapat Contoh", "Direktorat Contoh", "ID: 90300002",
    "S-8/BC.99/2026", "Biasa", "10 Okt", "Penolakan Permohonan PKSI a.n. PT Lain Sekali", "Direktorat Contoh", "ID: 90300003",
  ].join("\n"));
  const jendela = page.getByRole("dialog", { name: "Tempel dari Nadine" });
  await expect(jendela.getByRole("status").first()).toHaveText("1 naskah cocok dengan berkas Anda. Periksa, lalu simpan. 1 naskah lain dilewati.");
  await expect(jendela.getByText("1 naskah PKSI belum cocok dengan berkas Anda")).toBeVisible();
  // Yang lengkap tetap terlipat, dan isiannya terbuka dengan satu ketukan.
  await expect(jendela.getByText("Lengkap")).toBeVisible();
  await expect(jendela.getByLabel("Nomor surat permintaan data")).toBeHidden();
  await jendela.getByText("Catat permintaan data").first().click();
  await expect(jendela.getByLabel("Nomor surat permintaan data")).toHaveValue(`S-7${t}/BC.99/2026`);
  await expect(jendela.getByLabel("Tanggal surat permintaan data")).toHaveValue("2026-10-12");
  await jendela.getByRole("button", { name: "Simpan 1 berkas" }).click();
  await expect(page.getByText("1 berkas tersimpan dari Nadine.")).toBeVisible();
  expect((await riwayat(b.id)).at(-1)).toEqual(["permintaan_data", "2026-10-12"]);
});

test("naskah penolakan yang ditempel langsung bisa disimpan, hanya alasannya yang diisi sendiri", async ({ page, context }) => {
  const t = idBaru().slice(-5);
  await masuk(context, "tu");
  const b = await milikPelaksana(page, { nama_barang: `Sirup Tolak ${t}`, perusahaan: `PT Tolak ${t}` });
  await masuk(context, "pelaksana3");
  await page.goto("/berkas");
  await tempelDiLayar(page, [`S-5${t}/BC.99/2026`, "Biasa", "14 Okt", `Penolakan Permohonan PKSI a.n. PT Tolak ${t} -- Sirup Tolak ${t}`, "Direktorat Contoh", "ID: 90300004"].join("\n"));
  const jendela = page.getByRole("dialog", { name: "Tempel dari Nadine" });
  await expect(jendela.getByText("Isi alasan")).toBeVisible();
  await expect(jendela.getByLabel("Nomor surat penolakan")).toHaveValue(`S-5${t}/BC.99/2026`);
  await jendela.getByLabel("Alasan penolakan").fill("Contoh alasan penolakan.");
  await expect(jendela.getByText("Lengkap")).toBeVisible();
  await jendela.getByRole("button", { name: "Simpan 1 berkas" }).click();
  await expect(page.getByText("1 berkas tersimpan dari Nadine.")).toBeVisible();
  expect((await riwayat(b.id)).at(-1)).toEqual(["ditolak", "2026-10-14"]);
});

test("surat yang dijatuhkan ke daftar berkas dibaca, dicocokkan, dan ikut tersimpan", async ({ page, context }) => {
  const t = idBaru().slice(-5), nama = `surat-contoh-${t}.pdf`;
  const surat = pdf(["KEMENTERIAN CONTOH", `Nomor : S-6${t}/BC.99/2026`, "Tanggal : 13 Oktober 2026", `Hal : Permintaan Data Tambahan PKSI a.n. PT Jatuh ${t} - Teh Jatuh ${t}`, "Sehubungan dengan permohonan tanggal 1 Oktober 2026."]);
  await masuk(context, "tu");
  const b = await milikPelaksana(page, { nama_barang: `Teh Jatuh ${t}`, perusahaan: `PT Jatuh ${t}` });
  await masuk(context, "pelaksana3");
  await page.goto("/berkas");
  await seret(page, "dragenter", nama, surat);
  await expect(page.getByText("Lepaskan di mana saja")).toBeVisible();
  await seret(page, "drop", nama, surat);
  await expect(page.getByText("Lepaskan di mana saja")).toHaveCount(0);
  const jendela = page.getByRole("dialog", { name: "Tempel dari Nadine" });
  await expect(jendela.getByText("Lengkap")).toBeVisible({ timeout: 40_000 });
  await jendela.getByRole("button", { name: "Simpan 1 berkas" }).click();
  await expect(page.getByText("1 berkas tersimpan dari Nadine.")).toBeVisible();
  expect((await riwayat(b.id)).at(-1)).toEqual(["permintaan_data", "2026-10-13"]);
  expect((await db.dokumen.findMany({ where: { permohonan_id: b.id } })).map((d) => [d.jenis, d.nama_berkas])).toEqual([["permintaan_data", nama]]);
});

test("beberapa permohonan dari satu tempelan didaftarkan satu per satu, dan sisa isian wajib terlihat", async ({ page, context }) => {
  const id = [idBaru(), idBaru()], kepala = (i: number) => ["-", "Biasa", `${i + 8} Okt`, `PERMOHONAN PKSI PT ANTRE CONTOH ${i} -- LAMPU ${i}`, "Seksi Contoh I", `ID: ${id[i]}`].join("\n");
  await masuk(context, "tu");
  await page.goto("/permohonan/baru");
  await page.getByRole("button", { name: "Perusahaan", exact: true }).click();
  await expect(page.getByLabel("Nama perusahaan")).toBeFocused();
  await page.getByLabel("Nama perusahaan").blur();
  await tempelDiLayar(page, [0, 1].map(kepala).join("\n"));
  await page.getByRole("button", { name: "PT ANTRE CONTOH 1" }).click();
  await expect(page.getByLabel("ID Nadine permohonan")).toHaveValue(id[1]!);
  await page.getByRole("button", { name: "PT ANTRE CONTOH 0" }).click();
  await expect(page.getByLabel("Uraian barang")).toHaveValue("LAMPU 0");
  await expect(page.getByLabel("Tanggal diterima")).toHaveValue("2026-10-08");
  await expect(page.getByText("Isian wajib sudah lengkap")).toBeVisible();
  await page.getByRole("button", { name: "Daftarkan permohonan", exact: true }).click();
  await expect(page.locator('[data-uji="kode"]')).toBeVisible();
  await page.getByRole("button", { name: "Daftarkan permohonan berikutnya (1 lagi)" }).click();
  await expect(page.getByLabel("Nama perusahaan")).toHaveValue("");
  await page.getByRole("button", { name: "PT ANTRE CONTOH 1" }).click();
  await expect(page.getByLabel("ID Nadine permohonan")).toHaveValue(id[1]!);
});

test("satu berkas bermasalah tidak membatalkan yang lain, dan hak akses tetap diperiksa", async ({ page, context }) => {
  await masuk(context, "tu");
  const a = await daftar(page.request, { seksi: "Seksi Contoh I" }), b = await daftar(page.request, { seksi: "Seksi Contoh II" });
  const orang = await db.pengguna.findFirstOrThrow({ where: { email: "pelaksana1@contoh.go.id" } });
  const isi = { daftar: [a, b].map((x) => ({ id: x.id, pelaksana_id: orang.id })) };
  expect((await kirim(page.request, "/api/permohonan/banyak/bagikan", isi)).status()).toBe(403);
  await masuk(context, "kasi1");
  const h = await (await kirim(page.request, "/api/permohonan/banyak/bagikan", isi)).json();
  expect(h.berhasil).toEqual([a.id]);
  expect(h.gagal.map((g: { id: string }) => g.id)).toEqual([b.id]);
  expect((await db.permohonan.findUniqueOrThrow({ where: { id: b.id } })).pelaksana_id).toBeNull();
});

test("formulir terisi dari berkas PDF, dan berkasnya ikut tersimpan", async ({ page, context }) => {
  const id = idBaru();
  const berkas = { name: "permohonan-contoh.pdf", mimeType: "application/pdf", buffer: pdf(["Permohonan Penetapan Klasifikasi Sebelum Impor", "Nama Perusahaan : PT Berkas Contoh Makmur", "Alamat Perusahaan : Jalan Contoh Nomor 9", "Uraian Barang : Lampu Meja Contoh", "Rencana Pelabuhan Pemasukan : Tanjung Contoh"]) };
  await masuk(context, "tu");
  await page.goto("/permohonan/baru");
  await page.locator('.panel-isi input[type="file"]').setInputFiles(berkas);
  await expect(page.getByText(/isian terisi dari berkas/)).toBeVisible({ timeout: 40_000 });
  await expect(page.getByLabel("Nama perusahaan")).toHaveValue("PT Berkas Contoh Makmur");
  await expect(page.getByLabel("Uraian barang")).toHaveValue("Lampu Meja Contoh");
  await expect(page.getByLabel("Nama perusahaan")).toHaveAttribute("data-terisi", "");
  await page.getByLabel("ID Nadine permohonan").fill(id);
  await page.getByRole("button", { name: "Daftarkan permohonan" }).click();
  await expect(page.locator('[data-uji="kode"]')).toBeVisible();
  expect((await db.dokumen.findMany({ where: { permohonan: { id_nadine: id } } })).map((d) => [d.jenis, d.nama_berkas])).toEqual([["permohonan", "permohonan-contoh.pdf"]]);
  await masuk(context, "ptsp");
  expect((await page.request.post("/api/baca-berkas", { headers: { origin: ASAL }, multipart: { berkas } })).status()).toBe(403);
});

test("admin menempel banyak pegawai: semua tersimpan, atau tidak satu pun", async ({ page, context }) => {
  const t = idBaru();
  await masuk(context, "admin");
  await page.goto("/pengaturan/pengguna");
  await page.getByRole("button", { name: "Tempel banyak pegawai" }).click();
  const isi = page.getByLabel("Nama dan email");
  await isi.fill(`Pegawai Satu, S.E., satu${t}@contoh.go.id\nPegawai Dua tanpa email`);
  await page.getByLabel("Seksi", { exact: true }).fill("Seksi Contoh II");
  await page.getByRole("button", { name: "Simpan semua pegawai" }).click();
  await expect(page.locator("#daftar-galat")).toBeVisible();
  expect(await db.pengguna.count({ where: { email: { contains: t } } })).toBe(0);
  await isi.fill(`Pegawai Satu, S.E., satu${t}@contoh.go.id\nPegawai Dua\tdua${t}@contoh.go.id`);
  await page.getByRole("button", { name: "Simpan semua pegawai" }).click();
  await expect(page.getByText("Semua pegawai tersimpan.")).toBeVisible();
  expect((await db.pengguna.findMany({ where: { email: { contains: t } }, orderBy: { email: "asc" } })).map((p) => [p.nama, p.peran, p.seksi])).toEqual([["Pegawai Dua", "pelaksana", "Seksi Contoh II"], ["Pegawai Satu, S.E.", "pelaksana", "Seksi Contoh II"]]);
  await db.pengguna.updateMany({ where: { email: { contains: t } }, data: { aktif: false } });
});

test("hari libur resmi terisi, dan tahun tetap menunggu pernyataan admin", async () => {
  const tahun = (t: number, jenis: "nasional" | "cuti_bersama") => db.hari_libur.count({ where: { jenis, tanggal: { gte: new Date(`${t}-01-01`), lt: new Date(`${t + 1}-01-01`) } } });
  expect([await tahun(2026, "nasional"), await tahun(2026, "cuti_bersama"), await tahun(2027, "cuti_bersama")]).toEqual([17, 8, 8]);
});

test("iPhone mendapat penanda aplikasi dan layar pembuka untuk ukurannya", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
  const gambar = await page.locator('link[rel="apple-touch-startup-image"]').evaluateAll((d) => d.map((l) => l.getAttribute("href")!));
  expect(gambar.length).toBeGreaterThan(10);
  for (const g of gambar) expect((await request.get(g)).headers()["content-type"]).toBe("image/png");
});
