import { cookies } from "next/headers";
import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { rute } from "@/lib/rute";
import { NAMA_COOKIE } from "@/lib/sesi";

/** Untuk HP yang hilang: semua sesi berakhir dan notifikasi ke semua perangkat berhenti. */
export const POST = rute({ peran: ["tu", "pelaksana", "kasi", "kasubdit", "direktur", "ptsp", "admin"], skema: z.object({}) }, async ({ p }) => {
  await db.$transaction(async (k) => {
    await k.sesi.deleteMany({ where: { pengguna_id: p.id } });
    await k.langganan_push.deleteMany({ where: { pengguna_id: p.id } });
    await catatAudit(k, p, "Keluar dari semua perangkat", "pengguna", p.id);
  });
  (await cookies()).delete(NAMA_COOKIE);
});
