import { z } from "zod";
import { db } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { bolehMencoba } from "@/lib/batas-laju";
import { enkripsi } from "@/lib/kripto";
import { kirimSatu } from "@/lib/pekerjaan";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["tu", "pelaksana", "kasi", "kasubdit", "direktur", "ptsp", "admin"], skema: z.object({}) }, async ({ p }) => {
  if (!(await bolehMencoba(`push-coba:${p.id}`, 5, 10))) throw new Galat("Terlalu sering mencoba. Tunggu beberapa menit.", 429);
  const n = await db.notifikasi.create({ data: { kanal: "push", pengguna_id: p.id, judul: "HARMONI", isi: enkripsi("Notifikasi di perangkat ini sudah aktif."), tautan: "/akun" } });
  await kirimSatu(n.id);
  const h = await db.notifikasi.findUniqueOrThrow({ where: { id: n.id } });
  if (h.status !== "terkirim") throw new Galat("Notifikasi belum terkirim. Pastikan server terhubung ke internet, lalu coba lagi.", 502);
});
