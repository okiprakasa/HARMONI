import { db } from "./db";
import { dekripsi, enkripsi, hashKode, tokenAcak } from "./kripto";
import { ambilPengaturan } from "./pengaturan";

/** Bot hanya dipakai bila tokennya diisi di server dan salurannya dinyalakan admin. */
export const telegramSiap = async () => Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_BOT_NAMA && (await ambilPengaturan("notifikasi")).telegram);

class GalatTelegram extends Error { constructor(readonly kode: number) { super(`Telegram menjawab ${kode}`); } }

// Alamatnya memuat token, jadi tidak boleh ikut ke pesan galat atau catatan server.
async function panggil<T>(metode: string, isi: object, batas_ms = 15_000): Promise<T> {
  const r = await fetch(`${process.env.TELEGRAM_API ?? "https://api.telegram.org"}/bot${process.env.TELEGRAM_BOT_TOKEN}/${metode}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(isi), signal: AbortSignal.timeout(batas_ms),
  }).catch(() => { throw new Error("Telegram tidak bisa dihubungi"); });
  if (!r.ok) throw new GalatTelegram(r.status);
  return ((await r.json()) as { result: T }).result;
}

/** Tautan sekali pakai yang berlaku 15 menit. */
export async function buatTautan(pengguna_id: string) {
  const kode = tokenAcak();
  const data = { kode_hash: hashKode("telegram-kode", kode), kode_sampai: new Date(Date.now() + 15 * 60_000) };
  await db.telegram.upsert({ where: { pengguna_id }, create: { pengguna_id, ...data }, update: data });
  return `https://t.me/${process.env.TELEGRAM_BOT_NAMA}?start=${kode}`;
}

/** Salah berarti orangnya sudah tidak terhubung, sehingga pesannya dibatalkan. */
export async function kirimTelegram(pengguna_id: string, teks: string): Promise<boolean> {
  const t = await db.telegram.findUnique({ where: { pengguna_id }, include: { pengguna: { select: { aktif: true } } } });
  if (!t?.chat_id || !t.pengguna.aktif) return false;
  try {
    await panggil("sendMessage", { chat_id: dekripsi(t.chat_id), text: teks });
    return true;
  } catch (e) {
    // 403 berarti botnya diblokir atau obrolannya dihapus.
    if (!(e instanceof GalatTelegram) || e.kode !== 403) throw e;
    await db.telegram.deleteMany({ where: { pengguna_id } });
    return false;
  }
}

type Kabar = { update_id: number; message?: { text?: string; chat: { id: number; type: string } } };

export async function terimaPesan(m: NonNullable<Kabar["message"]>) {
  if (m.chat.type !== "private") return;
  const chat = String(m.chat.id), chat_hash = hashKode("telegram-chat", chat);
  const balas = (text: string) => panggil("sendMessage", { chat_id: chat, text }).catch(() => {});
  if (m.text?.trim() === "/stop") {
    await db.telegram.deleteMany({ where: { chat_hash } });
    return void (await balas("Sambungan ke HARMONI sudah diputus."));
  }
  const kode = /^\/start ([\w-]{43})$/.exec(m.text?.trim() ?? "")?.[1];
  const milik = kode ? await db.telegram.findFirst({ where: { kode_hash: hashKode("telegram-kode", kode), kode_sampai: { gt: new Date() }, pengguna: { aktif: true } } }) : null;
  if (!milik) return void (await balas("Buka halaman Akun di HARMONI, lalu pilih Hubungkan Telegram. Tautannya berlaku 15 menit."));
  await db.$transaction([
    db.telegram.deleteMany({ where: { chat_hash, pengguna_id: { not: milik.pengguna_id } } }),
    db.telegram.update({ where: { pengguna_id: milik.pengguna_id }, data: { chat_hash, chat_id: enkripsi(chat), kode_hash: null, kode_sampai: null } }),
  ]);
  await balas("Telegram Anda terhubung ke HARMONI. Pesannya hanya kalimat umum. Kirim /stop untuk memutus.");
}

const tunggu = (ms: number) => new Promise((s) => setTimeout(s, ms));
let berjalan = false;
/** Menunggu pesan dari Telegram tanpa membuka alamat masuk di server. */
export async function dengarkanTelegram() {
  if (berjalan) return;
  berjalan = true;
  let offset = 0;
  for (;;) {
    try {
      if (!(await telegramSiap())) { await tunggu(15_000); continue; }
      for (const k of await panggil<Kabar[]>("getUpdates", { offset, timeout: 25, allowed_updates: ["message"] }, 35_000)) {
        offset = k.update_id + 1;
        if (k.message) await terimaPesan(k.message).catch((e: unknown) => console.error("Pesan Telegram belum diproses:", e instanceof Error ? e.name : ""));
      }
    } catch (e) {
      console.error("Telegram belum tersambung:", e instanceof Error ? e.message : "");
      await tunggu(10_000);
    }
  }
}
