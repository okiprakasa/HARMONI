import { tutupServer } from "./henti";
import { PgBoss } from "pg-boss";
import * as webpush from "web-push";
import { SISTEM, catatAudit } from "./audit";
import { db } from "./db";
import { kirimEmail } from "./email";
import { kodeGalat } from "./galat";
import { hitungHariKerja, type AturanJam } from "./hari-kerja";
import { dekripsi } from "./kripto";
import { kabariSemua, pemegang } from "./layanan/penerima";
import { bangunkanAntrean, ingatkanImportir } from "./notifikasi";
import { bacaSemua, susunUlangSemua } from "./pustaka/pembaca";
import { ambilLibur, ambilPengaturan } from "./pengaturan";
import { penyimpanan } from "./penyimpanan";
import { pindai } from "./pindai";
import { hitungan, SERTA } from "./layanan/permohonan";
import { naikkanTiket } from "./layanan/tiket";
import { dengarkanTelegram, kirimTelegram } from "./telegram";
import { hariIni } from "./waktu";

const g = globalThis as { harmoniBoss?: PgBoss; harmoniMulai?: boolean; harmoniSapu?: number };
const pesan = kodeGalat;
/** Gangguan server email semalaman tidak boleh menghilangkan kode verifikasi. */
const COBA_SAMPAI = 48 * 3_600_000;

export async function kirimSatu(id: string) {
  // Diklaim lebih dulu supaya dua pekerja tidak mengirim pesan yang sama. Klaim lepas sendiri setelah 5 menit.
  const klaim = await db.notifikasi.updateMany({
    where: { id, status: "antre", kirim_setelah: { lte: new Date() } },
    data: { percobaan: { increment: 1 }, kirim_setelah: new Date(Date.now() + 300_000) },
  });
  if (!klaim.count) return;
  const n = await db.notifikasi.findUniqueOrThrow({ where: { id }, include: { pengguna: { include: { langganan: true } } } });
  const atur = await ambilPengaturan("notifikasi");
  const selesai = (status: "terkirim" | "batal", galat: string | null = null) =>
    db.notifikasi.update({ where: { id }, data: { status, isi: null, galat, dikirim_pada: status === "terkirim" ? new Date() : null } });
  try {
    if (!atur[n.kanal as "push" | "email" | "telegram"]) return void (await selesai("batal", "Saluran dimatikan di pengaturan."));
    const isi = dekripsi(n.isi!);
    if (n.kanal === "email") await kirimEmail(n.email!, n.judul, isi);
    else if (n.kanal === "telegram") {
      if (!(await kirimTelegram(n.pengguna_id!, `${n.judul}\n${isi}`))) return void (await selesai("batal", "Penerima belum terhubung ke Telegram."));
    } else {
      if (!n.pengguna?.langganan.length || !n.pengguna.aktif) return void (await selesai("batal", "Penerima belum mengaktifkan notifikasi HP."));
      const vapidDetails = { subject: process.env.VAPID_KONTAK!, publicKey: process.env.VAPID_PUBLIC_KEY!, privateKey: process.env.VAPID_PRIVATE_KEY! };
      const hasil = await Promise.allSettled(
        n.pengguna.langganan.map(async (l) => {
          try {
            await webpush.sendNotification({ endpoint: l.endpoint, keys: { p256dh: l.p256dh, auth: l.auth } }, JSON.stringify({ judul: n.judul, isi, tautan: n.tautan }), { vapidDetails, TTL: 86_400, timeout: 15_000 });
          } catch (e) {
            // 404 dan 410 berarti HP sudah berhenti berlangganan.
            if ([404, 410].includes((e as { statusCode?: number }).statusCode ?? 0)) await db.langganan_push.deleteMany({ where: { id: l.id } });
            throw e;
          }
        }),
      );
      if (hasil.every((h) => h.status === "rejected")) throw (hasil[0] as PromiseRejectedResult).reason;
    }
    await selesai("terkirim");
  } catch (e) {
    const habis = Date.now() - n.dibuat_pada.getTime() > COBA_SAMPAI;
    // Jeda bertambah: 1, 2, 4, ... paling lama 60 menit.
    await db.notifikasi.update({
      where: { id },
      data: { galat: pesan(e), status: habis ? "gagal" : "antre", ...(habis ? { isi: null } : { kirim_setelah: new Date(Date.now() + 60_000 * Math.min(60, 2 ** (n.percobaan - 1))) }) },
    });
  }
}

export async function pindaiSatu(id: string) {
  const d = await db.dokumen.findUnique({ where: { id } });
  if (!d || d.status_pindai !== "menunggu") return;
  await db.dokumen.update({ where: { id }, data: { percobaan_pindai: { increment: 1 } } });
  const hasil = await pindai(await penyimpanan.baca(d.kunci_simpan));
  await db.dokumen.update({ where: { id }, data: { status_pindai: hasil } });
  if (hasil === "bersih" && d.status_baca === "menunggu") await bacaSegera();
  if (hasil === "terinfeksi") await catatAudit(db, SISTEM, "Menahan dokumen terinfeksi", "dokumen", id, null, { permohonan_id: d.permohonan_id });
}

/** Memberi tahu pelaksana, atau Kasi bila berkasnya belum dipegang siapa pun, saat batas mendekat atau lewat. Status tidak pernah diubah sendiri. */
export async function periksaBatas(pada = hariIni()) {
  const [libur, berkas] = await Promise.all([
    ambilLibur(),
    db.permohonan.findMany({ where: { dibatalkan_pada: null, status: { notIn: ["terbit", "ditolak"] } }, include: SERTA }),
  ]);
  for (const b of berkas) {
    const h = hitungan(b, libur, pada);
    if (h.tanda === "aman" && !h.batasData) continue;
    const ke = await pemegang(db, b);
    const kabar = (jenis: string, isi: string) =>
      kabariSemua(db, ke, { judul: "Batas waktu", isi: `${isi} Buka HARMONI untuk melihatnya.`, permohonan_id: b.id, kunci_unik: `${jenis}:${b.id}` });
    if (h.dataLewat) await kabar(`data-lewat:${h.batasData}`, `Batas penyampaian data pada permohonan ${b.id_nadine} sudah lewat.`);
    else if (h.batasData && b.importir.perusahaan_id && hitungHariKerja(pada, h.batasData, libur) <= (b.aturan_jam as unknown as AturanJam).peringatan_kuning)
      await ingatkanImportir(db, b, b.importir.perusahaan_id, h.batasData);
    if (h.tanda === "mendekati") await kabar(`mendekati:${h.batas}`, `Permohonan ${b.id_nadine} mendekati batas waktu.`);
    if (h.tanda === "lewat") await kabar(`lewat:${h.batas}`, `Permohonan ${b.id_nadine} melewati batas waktu.`);
  }
}

async function sapu() {
  g.harmoniSapu = Date.now();
  const siap = await db.notifikasi.findMany({ where: { status: "antre", kirim_setelah: { lte: new Date() } }, orderBy: { kirim_setelah: "asc" }, take: 200, select: { id: true } });
  // Sepuluh sekaligus, supaya satu server yang lambat tidak menahan semua pesan.
  while (siap.length) await Promise.all(siap.splice(0, 10).map((n) => kirimSatu(n.id)));
}

async function sapuPindai() {
  // Yang paling jarang dicoba lebih dulu, supaya beberapa berkas bermasalah tidak menahan yang lain.
  const tunggu = await db.dokumen.findMany({ where: { status_pindai: "menunggu", dibatalkan_pada: null }, orderBy: [{ percobaan_pindai: "asc" }, { diunggah_pada: "asc" }], take: 50, select: { id: true } });
  let beruntun = 0;
  for (const d of tunggu) {
    beruntun = await pindaiSatu(d.id).then(() => 0, (e) => { console.error("Pemindaian belum berhasil:", pesan(e)); return beruntun + 1; });
    // Tiga kali berturut-turut berarti antivirusnya yang bermasalah. Dicoba lagi pada sapuan berikutnya.
    if (beruntun >= 3) break;
  }
}

async function bersihkan() {
  const lama = (hari: number) => new Date(Date.now() - hari * 86_400_000);
  await db.batas_laju.deleteMany({ where: { waktu: { lt: lama(1) } } });
  await db.otp.deleteMany({ where: { dibuat_pada: { lt: lama(1) } } });
  await db.sesi.deleteMany({ where: { kedaluwarsa: { lt: new Date() } } });
}

export async function pindaiSegera(id: string) {
  await g.harmoniBoss?.send("pindai-dokumen", { id }).catch((e) => console.error("Antrean pindai belum siap:", pesan(e)));
}

export async function bacaSegera() {
  await g.harmoniBoss?.send("baca-berkas").catch((e) => console.error("Antrean baca belum siap:", pesan(e)));
}
export async function susunUlangSegera() {
  await g.harmoniBoss?.send("susun-ulang").catch((e) => console.error("Antrean susun ulang belum siap:", pesan(e)));
}

export async function mulaiPekerjaan() {
  if (g.harmoniMulai) return;
  g.harmoniMulai = true;
  // Di server resmi, skema antrean sudah disiapkan karena peran aplikasi tidak boleh membuat skema.
  const skemaAda = await db.$queryRaw<{ ada: boolean }[]>`SELECT to_regnamespace('pgboss') IS NOT NULL AS ada`.then((r) => !!r[0]?.ada, () => false);
  const boss = new PgBoss({ connectionString: process.env.DATABASE_URL!, max: 4, createSchema: !skemaAda });
  boss.on("error", (e) => console.error("Antrean:", pesan(e)));
  try {
    await boss.start();
    // "short" menahan pekerjaan kembar untuk pesan yang sama selama yang pertama belum dimulai.
    await boss.createQueue("kirim", { policy: "short", retryLimit: 5, retryDelay: 20, retryBackoff: true });
    for (const q of ["baca-berkas", "susun-ulang"]) await boss.createQueue(q, { policy: "short", retryLimit: 2, retryDelay: 20 });
    for (const q of ["pindai-dokumen", "sapu", "sapu-pindai", "harian"]) await boss.createQueue(q, { retryLimit: 5, retryDelay: 20, retryBackoff: true });
    await boss.work<{ id: string }>("kirim", { pollingIntervalSeconds: 1, batchSize: 10 }, async (jobs) => { await Promise.all(jobs.map((j) => kirimSatu(j.data.id))); });
    await boss.work<{ id: string }>("pindai-dokumen", { pollingIntervalSeconds: 1 }, async (jobs) => { for (const j of jobs) await pindaiSatu(j.data.id); });
    await boss.work("sapu", async () => { await sapu(); });
    await boss.work("sapu-pindai", async () => { await sapuPindai(); await bacaSegera(); });
    await boss.work("baca-berkas", async () => { await bacaSemua(); });
    await boss.work("susun-ulang", async () => { await susunUlangSemua(); });
    await boss.work("harian", async () => { await periksaBatas(); await naikkanTiket(); await bersihkan(); await bangunkanAntrean(); });
    await boss.schedule("sapu", "* * * * *", null, { tz: "Asia/Jakarta" });
    await boss.schedule("sapu-pindai", "* * * * *", null, { tz: "Asia/Jakarta" });
    await boss.schedule("harian", "0 7 * * *", null, { tz: "Asia/Jakarta" });
    g.harmoniBoss = boss;
    void dengarkanTelegram();
    await boss.send("harian");
    g.harmoniSapu = Date.now();
    // Unggahan yang sedang berjalan dan pesan yang sedang dikirim diselesaikan dulu sebelum aplikasi berhenti.
    if (process.env.NEXT_MANUAL_SIG_HANDLE) for (const s of ["SIGTERM", "SIGINT"] as const) process.once(s, () => void Promise.all([tutupServer(12_000), boss.stop({ graceful: true, timeout: 8000 }).catch(() => {})]).finally(() => process.exit(0)));
  } catch (e) {
    g.harmoniMulai = false;
    console.error("Antrean belum berjalan, dicoba lagi dalam 30 detik:", pesan(e));
    await boss.stop().catch(() => {});
    setTimeout(() => void mulaiPekerjaan(), 30_000);
  }
}

/** Benar bila sapuan antrean berjalan dalam lima menit terakhir. */
export const antreanSehat = () => Date.now() - (g.harmoniSapu ?? 0) < 300_000;
