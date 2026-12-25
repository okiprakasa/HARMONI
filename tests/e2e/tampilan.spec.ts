import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { berkasId, db, masuk } from "./bantu";
import { ALAMAT } from "./lingkungan.mjs";

const HALAMAN: [string | null, string[]][] = [
  [null, ["/", "/faq", "/panduan", "/masuk", "/daftar", "/ketentuan"]],
  ["ptsp", ["/cari", "/ringkasan", "@90001234", "/tiket", "/tiket/baru", "#Barang contoh", "/akun"]],
  ["tu", ["/cari", "/permohonan/baru", "/impor", "@90001242", "/importir", "!PT Kimia Contoh Bersama"]],
  ["importir2@perusahaan.contoh", ["/saya", "~90001244", "/akun"]],
  ["pelaksana1", ["/panduan", "/berkas", "@90001240", "/faq/kelola", "/tiket", "#Barang contoh", "/tiket/piket", "/topik", "^TOPIK_A"]],
  ["pelaksana2", ["^TOPIK_A", "/pustaka", "$Susu Base Contoh 1L", "$Susu Base Contoh 1L/sunting", "$Krimer Nabati Bubuk Contoh", "/pustaka/baru", "/pustaka/arsip", "/pustaka/rujukan", "/pustaka/padanan", "="]],
  ["kasi2", ["/pustaka", "$Susu Base Contoh 1L", "/pustaka/ringkasan", "/pustaka/tinjau"]],
  ["direktur", ["/pustaka", "$Minuman Dasar Kopi Susu Contoh"]],
  ["kasi1", ["/berkas", "/dasbor", "/tiket", "#Perkembangan permohonan", "/tiket/piket"]],
  ["kasubdit", ["/tiket", "#Barang contoh", "/akun"]],
  ["admin", ["/pengaturan", "/pengaturan/pengguna", "/pengaturan/libur", "/pengaturan/jam", "/pengaturan/kolom", "/pengaturan/lainnya", "/pengaturan/audit", "/pustaka/tinjau", "/pustaka/padanan"]],
];
for (const [akun, daftar] of HALAMAN) {
  test(`halaman ${akun ?? "publik"}: muat di layar, terbaca, tanpa sumber luar`, async ({ page, context, isMobile }) => {
    const luar: string[] = [], galat: string[] = [];
    page.on("request", (r) => { if (![ALAMAT, "data:", "blob:"].some((a) => r.url().startsWith(a))) luar.push(r.url()); });
    page.on("console", (m) => { if (m.type() === "error") galat.push(m.text()); });
    page.on("pageerror", (e) => galat.push(e.message));
    if (akun) await masuk(context, akun);
    for (const h of daftar) {
      const kajian = async (nama: string) => (await db.kajian.findFirstOrThrow({ where: { nama_barang: nama }, orderBy: { dibuat_pada: "asc" } })).id;
      const alamat = h.startsWith("^") ? `/topik/${(await db.topik.findFirstOrThrow({ where: { nama: h.slice(1), pemilik: { email: "pelaksana1@contoh.go.id" } } })).id}` : h === "=" ? `/pustaka/bandingkan?a=${await kajian("Susu Base Contoh 1L")}&b=${await kajian("Minuman Dasar Kopi Susu Contoh")}` : h.startsWith("$") ? `/pustaka/${await kajian(h.slice(1).split("/")[0]!)}${h.includes("/") ? "/sunting" : ""}` : h.startsWith("@") ? `/permohonan/${await berkasId(h.slice(1))}` : h.startsWith("~") ? `/saya/${await berkasId(h.slice(1))}` : h.startsWith("!") ? `/importir/${(await db.pengajuan_akun.findFirstOrThrow({ where: { perusahaan: h.slice(1) }, orderBy: { dibuat_pada: "asc" } })).id}` : h.startsWith("#") ? `/tiket/${(await db.tiket.findFirstOrThrow({ where: { topik: h.slice(1) }, orderBy: { nomor: "asc" } })).id}` : h;
      await page.goto(alamat);
      await expect(page.locator("h1").first()).toBeAttached();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${alamat} melebar`).toBeLessThanOrEqual(0);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      expect(axe.violations.map((v) => `${alamat}: ${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
      expect(await page.locator("[id]").evaluateAll((e) => e.map((x) => x.id).filter((x, i, d) => d.indexOf(x) !== i)), `${alamat} penanda ganda`).toEqual([]);
      expect(await page.locator(".tombol.utama:visible").count(), `${alamat} tombol utama`).toBeLessThanOrEqual(1);
      if (process.env.GAMBAR) await page.screenshot({ path: `${process.env.GAMBAR}/${test.info().project.name}-${akun?.split("@")[0] ?? "publik"}-${h.replace(/\W+/g, "_")}.png`, fullPage: true });
      if (isMobile) {
        const kecil = await page.locator("button:visible, .menu a:visible, input:visible:not([type=checkbox], [type=radio]), select:visible").evaluateAll((e) => e.filter((x) => x.getBoundingClientRect().height < 43.5).map((x) => x.outerHTML.slice(0, 120)));
        expect(kecil, `${alamat} bidang sentuh`).toEqual([]);
        expect(await page.locator(".menu a").count()).toBeLessThanOrEqual(4);
      }
    }
    expect(luar).toEqual([]);
    expect(galat).toEqual([]);
  });
}
test("jendela dari menu bawah terbaca dan bidang sentuhnya cukup", async ({ page, context, isMobile }) => {
  await masuk(context, "pelaksana1");
  for (const [alamat, tombol] of [["/berkas", "Bantuan halaman ini"], ["/berkas", "Tempel dari Nadine"], ["/topik", "Tempel dari Nadine"], [`/topik/${(await db.topik.findFirstOrThrow({ where: { nama: "TOPIK_A" }, orderBy: { dibuat_pada: "asc" } })).id}`, "Baca isi surat"], [`/permohonan/${await berkasId("90001240")}`, "Catat uji lab"]] as const) {
    await page.goto(alamat);
    await page.getByRole("button", { name: tombol, exact: true }).click();
    await expect(page.locator("dialog")).toBeVisible();
    const axe = await new AxeBuilder({ page }).include("dialog").withTags(["wcag2a", "wcag2aa"]).analyze();
    expect(axe.violations.map((v) => `${tombol}: ${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
    expect(await page.locator("dialog .tombol.utama:visible").count(), tombol).toBeLessThanOrEqual(1);
    if (isMobile) expect(await page.locator("dialog button:visible").evaluateAll((e) => e.filter((x) => x.getBoundingClientRect().height < 43.5).length), tombol).toBe(0);
  }
});
test("tautan ke bagian ketentuan berhenti dengan judulnya terlihat", async ({ page }) => {
  await page.goto("/faq");
  await page.getByRole("link", { name: "Baca penafian" }).click();
  await expect(page).toHaveURL(/#penafian$/);
  for (const nama of ["Penafian", "Privasi dan penggunaan data"]) {
    if (nama !== "Penafian") await page.getByRole("navigation", { name: "Isi halaman" }).getByRole("link", { name: nama }).click();
    const judul = page.getByRole("heading", { name: nama, exact: true });
    await expect(judul).toBeInViewport({ ratio: 1 });
    // Kepala aplikasi menempel di HP dan tidak boleh menutupi judulnya.
    await expect.poll(() => judul.evaluate((e) => { const k = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(k.left + 5, k.top + 3)); })).toBe(true);
  }
});
test("PWA: manifest, ikon, dan service worker tersedia", async ({ page }) => {
  await page.goto("/");
  const m = await (await page.request.get("/manifest.webmanifest")).json();
  expect(m).toMatchObject({ display: "standalone", start_url: "/", theme_color: "#14294B" });
  for (const i of m.icons) expect((await page.request.get(i.src)).status()).toBe(200);
  expect(await page.evaluate(async () => Boolean((await navigator.serviceWorker.ready).active))).toBe(true);
});
test("tautan yang dibagikan menampilkan judul, pembuat, dan gambar aplikasi", async ({ page }) => {
  for (const alamat of ["/", "/masuk", "/berkas"]) {
    await page.goto(alamat);
    const isi = (nama: string) => page.locator(`meta[property="og:${nama}"]`).getAttribute("content");
    expect(await isi("title")).toBe("HARMONI oleh Oki Matra Prakasa");
    expect(await isi("image")).toBe(`${ALAMAT}/ikon/pratinjau.jpg`);
  }
  const gambar = await page.request.get("/ikon/pratinjau.jpg");
  expect(gambar.headers()["content-type"]).toBe("image/jpeg");
  expect((await gambar.body()).length).toBeLessThan(300_000);
  await page.goto("/masuk");
  await expect(page.getByText("Dikembangkan oleh Oki Matra Prakasa")).toBeVisible();
});
test.describe("tanpa service worker", () => {
  // Permintaan yang lewat service worker lolos dari page.route, sehingga jawaban server tidak tertahan.
  test.use({ serviceWorkers: "block" });
  test("menu langsung menanggapi ketukan walau server lambat, dan di HP hanya berisi ikon", async ({ page, context, isMobile }) => {
    await masuk(context, "pelaksana1");
    await page.goto("/berkas");
    const menu = page.getByRole("navigation", { name: "Menu utama" }), pustaka = menu.getByRole("link", { name: "Pustaka" }), cari = menu.getByRole("link", { name: "Cari" });
    const lebar = (await pustaka.locator(".nama-menu").boundingBox())!.width;
    if (isMobile) expect(lebar).toBeLessThanOrEqual(1); else expect(lebar).toBeGreaterThan(20);
    let lepas = () => {};
    const tahan = new Promise<void>((s) => { lepas = s; });
    await page.route((u) => u.searchParams.has("_rsc"), async (r) => { await tahan; await r.continue().catch(() => {}); });
    await pustaka.click();
    await expect(page.locator(".kerangka i").first()).toBeVisible();
    await expect(page.locator(".halaman")).toHaveCSS("opacity", "0");
    // Ketukan kedua tidak menunggu yang pertama, dan yang terakhir yang dibuka.
    await cari.click();
    await expect(cari.locator(".menunggu")).toBeAttached();
    await expect(pustaka.locator(".menunggu")).toHaveCount(0);
    lepas();
    await expect(page).toHaveURL(/\/cari$/);
    await expect(cari).toHaveAttribute("aria-current", "page");
    await expect(page.locator(".kerangka i").first()).toBeHidden();
    await expect(page.locator(".halaman")).toHaveCSS("opacity", "1");
  });
});
