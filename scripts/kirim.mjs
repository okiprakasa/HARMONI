// Satu perintah untuk memeriksa, commit, push, dan menunggu hasil GitHub. Keluarannya ringkas, catatan lengkapnya di .uji/kirim.
//   node scripts/kirim.mjs -m "Judul" [-m "Isi"] -- berkas...   mengirim berkas yang disebut
//   node scripts/kirim.mjs --lanjut                             memeriksa lagi lalu mengirim commit yang belum terkirim
//   node scripts/kirim.mjs --periksa                            hanya memeriksa
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import { fileURLToPath } from "node:url";
import { parseArgs, stripVTControlCharacters } from "node:util";
import { perintah as lewat } from "./perintah.mjs";
import { masalahBerkas, masalahIsi, ringkasGalat } from "./periksa-kirim.mjs";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const CATATAN = ".uji/kirim", KUNCI = ".git/kirim.lock";
const git = (...a) => execFileSync("git", ["-c", "core.quotePath=false", ...a], { encoding: "utf8", maxBuffer: 1 << 28 }).trimEnd();
const daftar = (...a) => git(...a).split("\0").filter(Boolean);
class Batal extends Error {}
const batal = (pesan) => { throw new Batal(pesan); };
const tidur = (ms) => new Promise((s) => setTimeout(s, ms));

/** Menjalankan satu pemeriksaan. Layar hanya menerima satu baris, atau bagian gagalnya. */
async function langkah(nama, perintah, ...arg) {
  const mulai = Date.now(), log = `${CATATAN}/${nama.replaceAll(" ", "-")}.log`;
  const { kode, isi } = await new Promise((selesai) => {
    const p = spawn(...lewat(perintah, arg, { stdio: ["ignore", "pipe", "pipe"] }));
    let isi = "";
    for (const s of [p.stdout, p.stderr]) s.setEncoding("utf8").on("data", (d) => (isi += d));
    p.on("error", (e) => selesai({ kode: 1, isi: e.message }));
    p.on("close", (kode) => selesai({ kode, isi }));
  });
  const bersih = stripVTControlCharacters(isi);
  writeFileSync(log, bersih);
  const gagal = kode !== 0;
  console.log(`${gagal ? "GAGAL" : "lulus"}  ${nama} (${Math.round((Date.now() - mulai) / 1000)} dtk)`);
  if (gagal) batal(`${ringkasGalat(bersih)}\nCatatan lengkap: ${log}`);
}
/** Menunggu semuanya selesai, supaya tidak ada pemeriksaan yang tertinggal berjalan. */
async function bersamaan(...janji) {
  const gagal = (await Promise.allSettled(janji)).filter((h) => h.status === "rejected");
  if (gagal.length) batal(gagal.map((h) => h.reason.message).join("\n\n"));
}
const terbuka = (port) => new Promise((s) => {
  const k = net.connect({ port, host: "127.0.0.1", timeout: 2000 });
  const jawab = (ya) => { k.destroy(); s(ya); };
  k.on("connect", () => jawab(true)).on("error", () => jawab(false)).on("timeout", () => jawab(false));
});

function kunci() {
  const lama = existsSync(KUNCI) ? Number(readFileSync(KUNCI, "utf8")) : 0;
  let hidup = false;
  try { if (lama) { process.kill(lama, 0); hidup = true; } } catch { /* proses lamanya sudah berhenti */ }
  if (hidup) batal("Pengiriman lain sedang berjalan. Tunggu sampai selesai.");
  rmSync(KUNCI, { force: true });
  writeFileSync(KUNCI, String(process.pid), { flag: "wx" });
  process.on("exit", () => rmSync(KUNCI, { force: true }));
}

const tambahan = (diff) => diff.split("\n").filter((x) => /^\+(?!\+\+ )/.test(x)).map((x) => x.slice(1));
const isiBerkas = (b) => { try { return readFileSync(b); } catch (e) { if (e.code === "ENOENT") return null; throw e; } };
const barisBaru = (berkas) => berkas.flatMap((b) => {
  const isi = isiBerkas(b);
  if (!isi) return [];
  if (isi.includes(0)) return [];
  return (git("ls-files", "--", b) ? tambahan(git("diff", "HEAD", "-U0", "--", b)) : isi.toString("utf8").split("\n")).map((teks) => ({ berkas: b, teks }));
});
const berubah = () => daftar("diff", "HEAD", "--name-only", "--no-renames", "-z");
const baru = () => daftar("ls-files", "--others", "--exclude-standard", "-z");
// Berkas baru yang ikut menentukan hasil uji atau build. Yang lain, misalnya gambar rancangan, tidak menghalangi.
const IKUT_DIUJI = /^(app|komponen|lib|prisma|public|scripts|server|tests|docs|alat|\.github|\.githooks)\/|^[^/]+\.(ts|mjs|json|ya?ml)$|^Dockerfile$/;

/** Yang diuji harus sama persis dengan yang dikirim, jadi perubahan lain di folder kerja menghentikan pengiriman. */
function periksaBerkas(berkas) {
  const ubah = berubah(), tambah = baru();
  const asing = berkas.filter((b) => !ubah.includes(b) && !tambah.includes(b));
  if (asing.length) batal(`Tidak ada perubahan pada: ${asing.join(", ")}. Sebutkan nama berkas, bukan folder.`);
  const luput = [...ubah, ...tambah.filter((b) => IKUT_DIUJI.test(b))].filter((b) => !berkas.includes(b));
  if (luput.length) batal(`Ada perubahan yang tidak disebut:\n  ${luput.join("\n  ")}\nIkutkan bila bagian dari pekerjaan ini. Bila milik sesi lain, tunggu sesi itu mengirim lebih dulu.`);
}
function sidik() {
  const h = createHash("sha256").update(git("rev-parse", "HEAD")).update(git("diff", "HEAD", "--binary"));
  for (const b of baru().filter((b) => IKUT_DIUJI.test(b))) { const isi = readFileSync(b); h.update(b).update(String(isi.length)).update(isi); }
  return h.digest("hex");
}

async function periksaSemua() {
  const mati = [];
  await Promise.all([["basis data", 5432], ["kotak email", 1025], ["antivirus", 3310]].map(async ([n, p]) => { if (!(await terbuka(p))) mati.push(n); }));
  if (mati.length) batal(`Belum berjalan: ${mati.join(", ")}. Jalankan "docker compose up -d", lalu ulangi.`);
  await langkah("klien data", "npx", "prisma", "generate");
  await bersamaan(langkah("tipe", "npm", "run", "tipe"), langkah("uji unit", "npm", "run", "uji"), langkah("celah pustaka", "npm", "audit", "--audit-level=high"));
  await langkah("build", "npm", "run", "build");
  await langkah("uji alur", "npm", "run", "uji:alur");
}

async function tungguGitHub(sha) {
  const jumlah = readdirSync(".github/workflows").filter((f) => /^\s+push:/m.test(readFileSync(`.github/workflows/${f}`, "utf8"))).length;
  const gh = (...a) => execFileSync("gh", a, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });
  for (const batas = Date.now() + 40 * 60_000; Date.now() < batas; await tidur(15_000)) {
    let jalan;
    try { jalan = JSON.parse(gh("run", "list", "--commit", sha, "--event", "push", "--json", "databaseId,name,status,conclusion,url")); } catch { continue; }
    if (jalan.length < jumlah || jalan.some((j) => j.status !== "completed")) continue;
    const gagal = jalan.filter((j) => j.conclusion !== "success");
    for (const j of jalan) console.log(`${gagal.includes(j) ? "GAGAL" : "lulus"}  GitHub: ${j.name}`);
    if (!gagal.length) return;
    batal(gagal.map((j) => {
      let isi = "";
      try { isi = gh("run", "view", String(j.databaseId), "--log-failed"); } catch { /* catatannya belum tersedia */ }
      const bersih = stripVTControlCharacters(isi).split("\n").map((b) => b.replace(/^[^\t]*\t[^\t]*\t\S+ ?/, "")).join("\n");
      writeFileSync(`${CATATAN}/github-${j.databaseId}.log`, bersih);
      return `${j.url}\n${ringkasGalat(bersih)}`;
    }).join("\n\n"));
  }
  batal("GitHub belum selesai setelah 40 menit. Periksa dengan: gh run list -L 4");
}

let terkirim = false;
try {
  const { values: v, positionals: berkas } = parseArgs({ allowPositionals: true, options: { m: { type: "string", short: "m", multiple: true }, lanjut: { type: "boolean" }, periksa: { type: "boolean" } } });
  const pesan = v.m?.join("\n\n") ?? "";
  if (!v.lanjut && !v.periksa && (!pesan || !berkas.length)) batal('Pakai: node scripts/kirim.mjs -m "Judul" -- berkas...');
  if ((v.lanjut || v.periksa) && berkas.length) batal("--lanjut dan --periksa tidak menerima nama berkas.");
  mkdirSync(CATATAN, { recursive: true });
  kunci();
  if (!v.periksa) {
    if (git("branch", "--show-current") !== "main") batal("Pengiriman hanya dari cabang main.");
    git("fetch", "--quiet", "origin", "main");
    if (Number(git("rev-list", "--count", "HEAD..origin/main"))) batal('Ada perubahan baru di GitHub. Jalankan "git pull --rebase", lalu ulangi.');
    periksaBerkas(berkas);
    const kirim = [...new Set([...berkas, ...daftar("log", "--format=", "--name-only", "--no-renames", "-z", "origin/main..HEAD")])];
    if (!kirim.length) batal("Tidak ada yang perlu dikirim.");
    // Setiap commit yang belum terkirim ikut disaring, karena riwayatnya juga terbuka untuk umum.
    const masalah = [...masalahBerkas(kirim), ...masalahIsi([
      ...barisBaru(berkas),
      ...tambahan(git("log", "-p", "-U0", "--format=", "origin/main..HEAD")).map((teks) => ({ berkas: "commit yang belum terkirim", teks })),
      ...`${pesan}\n${git("log", "--format=%B", "origin/main..HEAD")}`.split("\n").map((teks) => ({ berkas: "pesan commit", teks })),
    ])];
    if (masalah.length) batal(`Tidak boleh diunggah:\n  ${masalah.join("\n  ")}`);
  }
  const awal = sidik();
  await periksaSemua();
  if (sidik() !== awal) batal("Berkas berubah selama diperiksa, jadi hasilnya tidak berlaku. Ulangi setelah perubahannya selesai.");
  if (v.periksa) console.log("SELESAI  Semua pemeriksaan lulus. Tidak ada yang dikirim.");
  else {
    if (berkas.length) {
      git("add", "--", ...berkas);
      execFileSync("git", ["commit", "--quiet", "-F", "-", "--", ...berkas], { input: pesan, stdio: ["pipe", "ignore", "pipe"] });
    }
    const sha = git("rev-parse", "HEAD");
    execFileSync("git", ["push", "--quiet", "origin", "main"], { stdio: ["ignore", "ignore", "pipe"] });
    terkirim = true;
    console.log(`terkirim ${sha.slice(0, 7)} ke main, menunggu GitHub`);
    await tungguGitHub(sha);
    console.log("SELESAI  Terkirim, GitHub lulus, dan paket Docker sudah dibuat.");
  }
} catch (e) {
  console.error(e instanceof Batal ? e.message : (e.stderr?.toString() || e.message));
  console.error(terkirim ? "BELUM BERES  Sudah terkirim, tetapi pemeriksaan GitHub belum lulus." : "BATAL  Tidak ada yang dikirim.");
  process.exitCode = 1;
}
