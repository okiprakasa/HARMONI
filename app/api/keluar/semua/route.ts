import { cookies } from "next/headers";
import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { putusPerangkat } from "@/lib/layanan/pengguna";
import { rute } from "@/lib/rute";
import { NAMA_COOKIE } from "@/lib/sesi";
import { SEMUA_PERAN } from "@/lib/status";

/** Untuk HP yang hilang: semua sesi berakhir dan notifikasi ke semua perangkat berhenti. */
export const POST = rute({ peran: SEMUA_PERAN, skema: z.object({}) }, async ({ p }) => {
  await db.$transaction(async (k) => {
    await putusPerangkat(k, p.id);
    await catatAudit(k, p, "Keluar dari semua perangkat", "pengguna", p.id);
  });
  (await cookies()).delete(NAMA_COOKIE);
});
