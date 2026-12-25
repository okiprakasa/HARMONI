// Membuat gambar yang tampil saat tautan HARMONI dibagikan. Memotret halaman lacak, jadi aplikasinya harus berjalan: node scripts/pratinjau.mjs [alamat]
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const ALAMAT = process.argv[2] ?? "http://localhost:3000";
const huruf = readFileSync("node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2").toString("base64");
const b = await chromium.launch();
const hp = await b.newPage({ viewport: { width: 360, height: 720 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
await hp.goto(ALAMAT, { waitUntil: "networkidle" });
const layar = (await hp.screenshot()).toString("base64");
const h = await b.newPage({ viewport: { width: 1200, height: 630 } });
await h.setContent(`<!doctype html><style>
@font-face { font-family: Jakarta; src: url(data:font/woff2;base64,${huruf}); font-weight: 200 800; }
body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; background: #14294B; color: #fff; font-family: Jakarta; }
.teks { position: absolute; left: 72px; top: 88px; width: 640px; }
.merek { display: flex; align-items: center; gap: 28px; font-size: 80px; font-weight: 800; letter-spacing: 0.03em; line-height: 1; }
h1 { margin: 60px 0 0; font-size: 47px; line-height: 1.25; font-weight: 700; letter-spacing: -0.01em; }
p { margin: 26px 0 0; font-size: 29px; line-height: 1.4; color: #C9D3E4; }
b { color: #E3B24A; font-weight: 700; }
.hp { position: absolute; left: 776px; top: 60px; width: 340px; padding: 12px; border-radius: 48px; background: #070F1E; box-shadow: 0 0 0 2px #3A5178; }
.hp img { display: block; width: 100%; border-radius: 37px; }
</style>
<div class="teks">
<div class="merek"><svg width="116" height="116" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="#fff"/><path d="M30 24v52M70 24v52M30 50h40" stroke="#14294b" stroke-width="10" stroke-linecap="round" fill="none"/><circle cx="70" cy="76" r="13" fill="#b5851f" stroke="#fff" stroke-width="5"/></svg>HARMONI</div>
<h1>Pelacakan PKSI dan<br>Pustaka Klasifikasi Barang</h1>
<p>Himpunan Arsip dan Monitoring Klasifikasi</p>
<p>oleh <b>Oki Matra Prakasa</b></p>
</div>
<div class="hp"><img src="data:image/png;base64,${layar}"></div>`);
await h.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((g) => g.decode())]));
// JPG di bawah 300 KB, karena WhatsApp melewatkan gambar yang lebih besar.
await h.screenshot({ path: "public/ikon/pratinjau.jpg", type: "jpeg", quality: 88 });
await b.close();
