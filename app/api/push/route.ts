import { z } from "zod";
import { db } from "@/lib/db";
import { rute } from "@/lib/rute";
const semua = ["tu", "pelaksana", "kasi", "kasubdit", "direktur", "ptsp", "admin"] as const;
// Server hanya boleh mengirim ke layanan push resmi milik peramban, bukan ke alamat sembarang.
const TUAN = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
const skema = z.object({ endpoint: z.url({ protocol: /^https$/, hostname: TUAN, error: "Peramban ini belum didukung untuk notifikasi." }).max(1000), keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }) });
export const POST = rute({ peran: [...semua], skema }, async ({ p, isi }) => {
  const data = { pengguna_id: p.id, endpoint: isi.endpoint, ...isi.keys };
  await db.langganan_push.upsert({ where: { endpoint: isi.endpoint }, create: data, update: data });
});
export const DELETE = rute({ peran: [...semua], skema: z.object({ endpoint: z.string().max(1000) }) }, async ({ p, isi }) => {
  await db.langganan_push.deleteMany({ where: { endpoint: isi.endpoint, pengguna_id: p.id } });
});
