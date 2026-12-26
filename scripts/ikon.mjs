// Membuat ikon aplikasi dan layar pembuka iPhone.
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const gambar = (s, tepi, bulat) => `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 100 100"><rect width="100" height="100" rx="${bulat}" fill="#14294B"/><g transform="translate(50 50) scale(${tepi}) translate(-50 -50)"><path d="M30 22.2v55.6M70 22.2v55.6M30 50h40" stroke="#fff" stroke-width="9.4" stroke-linecap="round" fill="none"/><circle cx="70" cy="77.8" r="12" fill="#B5851F" stroke="#14294B" stroke-width="5"/></g></svg>`;
const b = await chromium.launch();
for (const [nama, s, tepi, bulat] of [["192", 192, 0.9, 20], ["512", 512, 0.9, 20], ["maskable", 512, 0.68, 0], ["apple", 180, 0.82, 0]]) {
  const h = await b.newPage({ viewport: { width: s, height: s } });
  await h.setContent(`<style>body{margin:0}svg{display:block}</style>${gambar(s, tepi, bulat)}`);
  await h.screenshot({ path: `public/ikon/${nama}.png`, omitBackground: true });
}
mkdirSync("public/ikon/pembuka", { recursive: true });
for (const [w, h, skala] of JSON.parse(readFileSync("lib/ukuran-iphone.json", "utf8"))) {
  const l = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: skala });
  await l.setContent(`<style>body{margin:0;height:100vh;display:grid;place-items:center;background:#14294B}</style>${gambar(132, 1, 0)}`);
  await l.screenshot({ path: `public/ikon/pembuka/${w}x${h}@${skala}.png` });
}
await b.close();
