import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { berkasId, db, masuk } from "./bantu";

const HALAMAN: [string | null, string[]][] = [
  [null, ["/", "/faq", "/panduan", "/masuk", "/daftar"]],
  ["ptsp", ["/cari", "@90001234", "/tiket", "/tiket/baru", "#Barang contoh", "/akun"]],
  ["tu", ["/cari", "/permohonan/baru", "/impor", "@90001242", "/importir", "!PT Kimia Contoh Bersama"]],
  ["importir2@perusahaan.contoh", ["/saya", "~90001244", "/akun"]],
  ["pelaksana1", ["/berkas", "@90001240", "/faq/kelola", "/tiket", "#Barang contoh", "/tiket/piket"]],
  ["kasi1", ["/berkas", "/dasbor", "/tiket", "#Perkembangan permohonan", "/tiket/piket"]],
  ["kasubdit", ["/tiket", "#Barang contoh", "/akun"]],
  ["admin", ["/pengaturan", "/pengaturan/pengguna", "/pengaturan/libur", "/pengaturan/jam", "/pengaturan/kolom", "/pengaturan/lainnya", "/pengaturan/audit"]],
];
for (const [akun, daftar] of HALAMAN) {
  test(`halaman ${akun ?? "publik"}: muat di layar, terbaca, tanpa sumber luar`, async ({ page, context, isMobile }) => {
    const luar: string[] = [], galat: string[] = [];
    page.on("request", (r) => { if (!/^(http:\/\/localhost:3100|data:|blob:)/.test(r.url())) luar.push(r.url()); });
    page.on("console", (m) => { if (m.type() === "error") galat.push(m.text()); });
    page.on("pageerror", (e) => galat.push(e.message));
    if (akun) await masuk(context, akun);
    for (const h of daftar) {
      const alamat = h.startsWith("@") ? `/permohonan/${await berkasId(h.slice(1))}` : h.startsWith("~") ? `/saya/${await berkasId(h.slice(1))}` : h.startsWith("!") ? `/importir/${(await db.pengajuan_akun.findFirstOrThrow({ where: { perusahaan: h.slice(1) }, orderBy: { dibuat_pada: "asc" } })).id}` : h.startsWith("#") ? `/tiket/${(await db.tiket.findFirstOrThrow({ where: { topik: h.slice(1) }, orderBy: { nomor: "asc" } })).id}` : h;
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
test("PWA: manifest, ikon, dan service worker tersedia", async ({ page }) => {
  await page.goto("/");
  const m = await (await page.request.get("/manifest.webmanifest")).json();
  expect(m).toMatchObject({ display: "standalone", start_url: "/", theme_color: "#14294B" });
  for (const i of m.icons) expect((await page.request.get(i.src)).status()).toBe(200);
  expect(await page.evaluate(async () => Boolean((await navigator.serviceWorker.ready).active))).toBe(true);
});
