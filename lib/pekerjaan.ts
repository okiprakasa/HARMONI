import { PgBoss } from "pg-boss";
import * as webpush from "web-push";
import { SISTEM, catatAudit } from "./audit";
import { db } from "./db";
import { kirimEmail } from "./email";
import { dekripsi } from "./kripto";
import { bangunkanAntrean, kabariPegawai } from "./notifikasi";
import { ambilLibur, ambilPengaturan } from "./pengaturan";
import { penyimpanan } from "./penyimpanan";
import { pindai } from "./pindai";
import { hitungan, SERTA } from "./layanan/permohonan";
import { naikkanTiket } from "./layanan/tiket";
import { dengarkanTelegram, kirimTelegram } from "./telegram";
import { hariIni } from "./waktu";

const g = globalThis as { harmoniBoss?: PgBoss; harmoniMulai?: boolean };
const pesan = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);
const MAKS_PERCOBAAN = 8;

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
    const habis = n.percobaan >= MAKS_PERCOBAAN;
    // Jeda bertambah: 1, 2, 4, ... menit.
    await db.notifikasi.update({
      where: { id },
      data: { galat: pesan(e), status: habis ? "gagal" : "antre", ...(habis ? { isi: null } : { kirim_setelah: new Date(Date.now() + 60_000 * 2 ** (n.percobaan - 1)) }) },
    });
  }
}

export async function pindaiSatu(id: string) {
  const d = await db.dokumen.findUnique({ where: { id } });
  if (!d || d.status_pindai !== "menunggu") return;
  const hasil = await pindai(await penyimpanan.baca(d.kunci_simpan));
  await db.dokumen.update({ where: { id }, data: { status_pindai: hasil } });
  if (hasil === "terinfeksi") await catatAudit(db, SISTEM, "Menahan dokumen terinfeksi", "dokumen", id, null, { permohonan_id: d.permohonan_id });
}

/** Memberi tahu pelaksana saat batas mendekat atau lewat. Status tidak pernah diubah sendiri. */
export async function periksaBatas(pada = hariIni()) {
  const [libur, berkas] = await Promise.all([
    ambilLibur(),
    db.permohonan.findMany({ where: { dibatalkan_pada: null, status: { notIn: ["terbit", "ditolak"] }, pelaksana_id: { not: null } }, include: SERTA }),
  ]);
  for (const b of berkas) {
    const h = hitungan(b, libur, pada);
    const kabar = (jenis: string, isi: string) =>
      kabariPegawai(db, b.pelaksana_id!, { judul: "Batas waktu", isi: `${isi} Buka HARMONI untuk melihatnya.`, permohonan_id: b.id, kunci_unik: `${jenis}:${b.id}` });
    if (h.dataLewat) await kabar(`data-lewat:${h.batasData}`, `Batas penyampaian data pada permohonan ${b.id_nadine} sudah lewat.`);
    if (h.tanda === "mendekati") await kabar(`mendekati:${h.batas}`, `Permohonan ${b.id_nadine} mendekati batas waktu.`);
    if (h.tanda === "lewat") await kabar(`lewat:${h.batas}`, `Permohonan ${b.id_nadine} melewati batas waktu.`);
  }
}

async function sapu() {
  const siap = await db.notifikasi.findMany({ where: { status: "antre", kirim_setelah: { lte: new Date() } }, take: 200, select: { id: true } });
  for (const n of siap) await kirimSatu(n.id);
  const tunggu = await db.dokumen.findMany({ where: { status_pindai: "menunggu", dibatalkan_pada: null }, take: 50, select: { id: true } });
  for (const d of tunggu) await pindaiSatu(d.id).catch((e) => console.error("Pemindaian belum berhasil:", pesan(e)));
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

export async function mulaiPekerjaan() {
  if (g.harmoniMulai) return;
  g.harmoniMulai = true;
  const boss = new PgBoss({ connectionString: process.env.DATABASE_URL!, max: 4 });
  boss.on("error", (e) => console.error("Antrean:", pesan(e)));
  try {
    await boss.start();
    // "short" menahan pekerjaan kembar untuk pesan yang sama selama yang pertama belum dimulai.
    await boss.createQueue("kirim", { policy: "short", retryLimit: 5, retryDelay: 20, retryBackoff: true });
    for (const q of ["pindai-dokumen", "sapu", "harian"]) await boss.createQueue(q, { retryLimit: 5, retryDelay: 20, retryBackoff: true });
    await boss.work<{ id: string }>("kirim", { pollingIntervalSeconds: 1, batchSize: 10 }, async (jobs) => { await Promise.all(jobs.map((j) => kirimSatu(j.data.id))); });
    await boss.work<{ id: string }>("pindai-dokumen", { pollingIntervalSeconds: 1 }, async (jobs) => { for (const j of jobs) await pindaiSatu(j.data.id); });
    await boss.work("sapu", async () => { await sapu(); });
    await boss.work("harian", async () => { await periksaBatas(); await naikkanTiket(); await bersihkan(); await bangunkanAntrean(); });
    await boss.schedule("sapu", "* * * * *", null, { tz: "Asia/Jakarta" });
    await boss.schedule("harian", "0 7 * * *", null, { tz: "Asia/Jakarta" });
    g.harmoniBoss = boss;
    void dengarkanTelegram();
    await boss.send("harian");
  } catch (e) {
    g.harmoniMulai = false;
    console.error("Antrean belum berjalan, dicoba lagi dalam 30 detik:", pesan(e));
    await boss.stop().catch(() => {});
    setTimeout(() => void mulaiPekerjaan(), 30_000);
  }
}
