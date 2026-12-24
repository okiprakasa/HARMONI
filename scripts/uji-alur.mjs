// Uji alur dibagi tiga bagian yang berjalan bersamaan. Semua uji tetap dijalankan, hanya lebih cepat selesai.
import { spawn } from "node:child_process";
import { cpSync } from "node:fs";
import { perintah } from "./perintah.mjs";
cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
cpSync("public", ".next/standalone/public", { recursive: true });
const BAGIAN = 3;
const hasil = await Promise.all(Array.from({ length: BAGIAN }, (_, i) => new Promise((selesai) => {
  const env = { ...process.env, SUDAH_DISALIN: "ya", PORT_UJI: String(3100 + i), DATABASE_URL_UJI: `postgresql://harmoni:harmoni@localhost:5432/harmoni_uji_${Date.now()}_${i}` };
  const p = spawn(...perintah("npx", ["playwright", "test", `--shard=${i + 1}/${BAGIAN}`, `--output=test-results/${i}`, ...process.argv.slice(2)], { env }));
  let isi = "";
  for (const s of [p.stdout, p.stderr]) s.on("data", (d) => (isi += d));
  p.on("exit", (kode) => selesai({ kode, isi }));
})));
for (const h of hasil) console.log(h.isi);
process.exit(hasil.some((h) => h.kode) ? 1 : 0);
