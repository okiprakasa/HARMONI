// Menyiapkan basis data uji yang selalu baru, lalu menjalankan hasil build.
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync } from "node:fs";
import { perintah } from "./perintah.mjs";
import { URL_UJI, lingkungan } from "../tests/e2e/lingkungan.mjs";
const env = { ...process.env, ...lingkungan };
// "migrate deploy" membuat basis data bila belum ada. Tidak ada basis data yang dikosongkan atau dihapus.
const npx = (...a) => execFileSync(...perintah("npx", a, { env, stdio: "inherit" }));
if (!/\/harmoni_uji_\w+$/.test(URL_UJI)) throw new Error("Nama basis data uji harus diawali harmoni_uji_.");
npx("prisma", "migrate", "deploy");
npx("prisma", "db", "seed");
if (!process.env.SUDAH_DISALIN) {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
  cpSync("public", ".next/standalone/public", { recursive: true });
}
if (!existsSync(".next/standalone/server.js")) throw new Error("Jalankan npm run build lebih dulu.");
const s = spawn("node", [".next/standalone/server.js"], { env, stdio: "inherit" });
for (const t of ["SIGINT", "SIGTERM"]) process.on(t, () => s.kill(t));
s.on("exit", (k) => process.exit(k ?? 0));
