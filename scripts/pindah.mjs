// Memindahkan HARMONI ke komputer lain, lengkap dengan data, kunci, dan sambungan alamatnya.
//   node scripts/pindah.mjs kemas [folder]    di komputer lama: membuat paket pindahan
//   node scripts/pindah.mjs lepas             di komputer lama: mematikan sambungan alamat
//   node scripts/pindah.mjs pasang [folder]   di komputer baru: memasang paket itu
//   node scripts/pindah.mjs sambung           di komputer baru: menyalakan sambungan alamat
// Panduannya di docs/PINDAH.md. Paketnya berisi kunci. Simpan di luar folder proyek dan hapus setelah selesai.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, chmodSync, closeSync, cpSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PROYEK = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
process.chdir(PROYEK);
const [, , aksi, arg] = process.argv;
const PAKET = path.resolve(arg ?? path.join(homedir(), "Pindahan-HARMONI"));
const SAMBUNGAN = path.join(homedir(), ".cloudflared"), KONTAINER = "harmoni-domain";
const CLAUDE = path.join(homedir(), ".claude"), MEMORI = path.join(CLAUDE, "projects", PROYEK.replace(/[^a-zA-Z0-9]/g, "-"), "memory");
// Hanya untuk komputer sendiri. Yang ada di TERTUTUP tidak boleh masuk Git, karena repositorinya publik.
const TERTUTUP = ["SPESIFIKASI-HARMONI.md", "CLAUDE.md", ".claude"], LOKAL = [".env", ...TERTUTUP];

class Batal extends Error {}
const batal = (p) => { throw new Batal(p); };
/** Menjalankan docker. `dari` dan `ke` adalah berkas untuk masukan dan keluaran. */
function docker(a, { dari, ke, diam } = {}) {
  const masuk = dari ? openSync(dari, "r") : "ignore", keluar = ke ? openSync(ke, "w", 0o600) : diam ? "pipe" : "inherit";
  const r = spawnSync("docker", a, { stdio: [masuk, keluar, diam ? "pipe" : "inherit"], encoding: "utf8" });
  for (const f of [masuk, keluar]) if (typeof f === "number") closeSync(f);
  if (r.error) batal("Docker tidak ditemukan. Pasang dan jalankan Docker lebih dulu.");
  if (r.status !== 0 && !diam) batal(`Gagal: docker ${a.join(" ")}`);
  return { lulus: r.status === 0, isi: (r.stdout ?? "").trim() };
}
const susun = (a, o) => docker(["compose", "--profile", "lengkap", ...a], o);
const tersambung = () => docker(["ps", "-q", "-f", `name=^${KONTAINER}$`], { diam: true }).isi !== "";
const isiFolder = (f, awal = f) => readdirSync(f, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? isiFolder(path.join(f, e.name), awal) : [path.relative(awal, path.join(f, e.name)).replaceAll("\\", "/")]));
const sidik = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
/** Menyalin hanya bila tujuannya belum ada, supaya isi komputer baru tidak tertimpa. */
function salin(dari, ke, nama) {
  if (!existsSync(dari)) return;
  if (existsSync(ke)) return console.log(`dilewati  ${nama}, karena sudah ada di sini`);
  mkdirSync(path.dirname(ke), { recursive: true });
  // Mac menambah berkas "._" di flashdisk. Isinya tidak berguna di komputer lain.
  cpSync(dari, ke, { recursive: true, filter: (f) => !/^(\._.*|\.DS_Store)$/.test(path.basename(f)) });
  console.log(`disalin   ${nama}`);
}
/** Skill, agent, dan alat Claude buatan sendiri yang berlaku di semua proyek. "synced" dan yang berawalan titik diurus aplikasi Claude. */
function salinPribadi(dari, ke) {
  for (const jenis of ["skills", "agents", "alat"]) {
    const asal = path.join(dari, jenis);
    for (const n of existsSync(asal) ? readdirSync(asal) : []) if (!n.startsWith(".") && n !== "synced") salin(path.join(asal, n), path.join(ke, jenis, n), `${jenis}/${n} Claude`);
  }
}

function kemas() {
  if (PAKET === PROYEK || PAKET.startsWith(PROYEK + path.sep)) batal("Simpan paket di luar folder proyek, karena isinya kunci.");
  if (existsSync(PAKET)) batal(`${PAKET} sudah ada. Pindahkan atau hapus dulu, atau sebut folder lain.`);
  mkdirSync(PAKET, { recursive: true, mode: 0o700 });
  susun(["exec", "-T", "db", "pg_dump", "-U", "harmoni", "-d", "harmoni", "-Fc"], { ke: path.join(PAKET, "data.dump") });
  susun(["exec", "-T", "db", "pg_restore", "-l"], { dari: path.join(PAKET, "data.dump"), diam: true }).lulus || batal("Salinan basis data tidak terbaca.");
  susun(["exec", "-T", "app", "tar", "-C", "/data/berkas", "-cf", "-", "."], { ke: path.join(PAKET, "berkas.tar") });
  for (const f of LOKAL) salin(f, path.join(PAKET, "lokal", f), f);
  salin(SAMBUNGAN, path.join(PAKET, "sambungan"), "kunci sambungan alamat");
  salin(MEMORI, path.join(PAKET, "claude", "memory"), "memori Claude");
  salin(path.join(CLAUDE, "CLAUDE.md"), path.join(PAKET, "claude", "CLAUDE.md"), "aturan umum Claude");
  salinPribadi(CLAUDE, path.join(PAKET, "claude"));
  salin(path.join("docs", "PINDAH.md"), path.join(PAKET, "BACA-DULU.md"), "panduan pindah");
  salin(path.join("docs", "PINDAH-WINDOWS.md"), path.join(PAKET, "BACA-DULU-WINDOWS.md"), "panduan pindah ke Windows");
  writeFileSync(path.join(PAKET, "SIDIK"), isiFolder(PAKET).filter((f) => path.basename(f) !== ".DS_Store").map((f) => `${sidik(path.join(PAKET, f))}  ${f}\n`).join(""));
  console.log(`\nSELESAI  Paket ada di ${PAKET}. Isinya kunci, jadi jangan dikirim lewat chat atau email.`);
  if (tersambung()) console.log("CATATAN  Alamatnya masih tersambung ke komputer ini. Perubahan data setelah ini tidak ikut terbawa.");
}

function pasang() {
  if (!existsSync(path.join(PAKET, "SIDIK"))) batal(`Paket pindahan tidak ditemukan di ${PAKET}.`);
  const rusak = readFileSync(path.join(PAKET, "SIDIK"), "utf8").split("\n").filter(Boolean).map((b) => [b.slice(0, 64), b.slice(66)]).filter(([s, f]) => !existsSync(path.join(PAKET, f)) || sidik(path.join(PAKET, f)) !== s);
  if (rusak.length) batal(`Paket tidak lengkap atau rusak: ${rusak.map(([, f]) => f).join(", ")}. Salin ulang dari komputer lama.`);
  // Dikecualikan dari Git sebelum disalin, supaya tidak pernah sempat terunggah.
  const kecuali = path.join(".git", "info", "exclude");
  let ada;
  try { ada = readFileSync(kecuali, "utf8").split(/\r?\n/); } catch { batal("Jalankan dari hasil git clone."); }
  const kurang = TERTUTUP.map((f) => (f === ".claude" ? ".claude/" : f)).filter((f) => !ada.includes(f));
  if (kurang.length) appendFileSync(kecuali, `\n${kurang.join("\n")}\n`);
  // Setelan ini tidak ikut terbawa git clone. Tanpa ini, commit di komputer baru tidak diperiksa dari kunci rahasia.
  if (spawnSync("git", ["config", "core.hooksPath", ".githooks"]).status !== 0) batal("Pemeriksa rahasia belum bisa dipasang. Pastikan Git terpasang, lalu ulangi.");
  if (existsSync(".env") && sidik(".env") !== sidik(path.join(PAKET, "lokal", ".env"))) batal("Sudah ada .env yang berbeda di sini. Ganti namanya dulu, karena data lama hanya terbaca dengan kunci lamanya.");
  for (const f of LOKAL) salin(path.join(PAKET, "lokal", f), f, f);
  salin(path.join(PAKET, "sambungan"), SAMBUNGAN, "kunci sambungan alamat");
  salin(path.join(PAKET, "claude", "memory"), MEMORI, "memori Claude");
  salin(path.join(PAKET, "claude", "CLAUDE.md"), path.join(CLAUDE, "CLAUDE.md"), "aturan umum Claude");
  salinPribadi(path.join(PAKET, "claude"), CLAUDE);
  if (process.platform !== "win32") { chmodSync(".env", 0o600); if (existsSync(SAMBUNGAN)) chmodSync(SAMBUNGAN, 0o700); }

  susun(["up", "-d", "--wait", "db"]);
  const tabel = susun(["exec", "-T", "db", "psql", "-U", "harmoni", "-Atc", "select count(*) from pg_tables where schemaname not in ('pg_catalog', 'information_schema')"], { diam: true });
  if (!tabel.lulus || tabel.isi !== "0") batal("Basis data di sini sudah berisi, jadi tidak ditimpa. Pemasangan hanya untuk komputer yang belum pernah menjalankan HARMONI.");
  // Basis data paling akhir, supaya pemasangan yang terputus bisa diulang dari awal.
  susun(["build"]);
  susun(["run", "--rm", "--no-deps", "-T", "--entrypoint", "tar", "app", "-C", "/data/berkas", "-xf", "-"], { dari: path.join(PAKET, "berkas.tar") });
  console.log("dipulihkan  berkas unggahan");
  susun(["exec", "-T", "db", "pg_restore", "-U", "harmoni", "-d", "harmoni", "--exit-on-error", "--single-transaction"], { dari: path.join(PAKET, "data.dump") });
  console.log("dipulihkan  basis data");
  susun(["up", "-d", "--wait", "app"]);
  susun(["up", "-d"]);
  console.log("\nSELESAI  HARMONI berjalan di http://localhost:3000. Setelah alamat di komputer lama dilepas, jalankan: node scripts/pindah.mjs sambung");
}

function sambung() {
  if (!existsSync(path.join(SAMBUNGAN, "config.yml"))) batal(`Kunci sambungan tidak ada di ${SAMBUNGAN}.`);
  if (tersambung()) return console.log("Alamatnya sudah tersambung dari komputer ini.");
  const jaringan = docker(["inspect", "-f", "{{range $n, $_ := .NetworkSettings.Networks}}{{$n}}{{end}}", susun(["ps", "-q", "app"], { diam: true }).isi || batal("HARMONI belum berjalan di sini.")], { diam: true }).isi;
  docker(["rm", KONTAINER], { diam: true });
  // Di Linux, kuncinya hanya terbaca oleh pemiliknya.
  const pemilik = process.platform === "linux" ? ["--user", `${process.getuid()}:${process.getgid()}`] : [];
  docker(["run", "-d", "--name", KONTAINER, "--restart", "unless-stopped", "--network", jaringan, ...pemilik, "-v", `${SAMBUNGAN}:/home/nonroot/.cloudflared:ro`, "cloudflare/cloudflared:latest", "tunnel", "--no-autoupdate", "run"]);
  console.log("SELESAI  Alamatnya tersambung dari komputer ini. Pastikan sudah dilepas di komputer lama.");
}
function lepas() {
  if (!tersambung()) return console.log("Alamatnya memang tidak tersambung dari komputer ini.");
  docker(["stop", KONTAINER], { diam: true });
  console.log("SELESAI  Alamatnya dilepas. HARMONI di sini masih bisa dibuka di http://localhost:3000.");
}

let sebagian = false;
try {
  const pilihan = { kemas, pasang, sambung, lepas };
  if (!Object.hasOwn(pilihan, aksi ?? "")) batal("Pakai: node scripts/pindah.mjs kemas | lepas | pasang | sambung");
  sebagian = aksi === "kemas" && !existsSync(PAKET);
  pilihan[aksi]();
} catch (e) {
  if (!(e instanceof Batal)) throw e;
  // Paket yang belum selesai tidak ditinggalkan, supaya tidak terbawa sebagai paket yang utuh.
  if (sebagian) rmSync(PAKET, { recursive: true, force: true });
  console.error(`BATAL  ${e.message}`);
  process.exitCode = 1;
}
