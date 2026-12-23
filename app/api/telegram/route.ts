import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { rute } from "@/lib/rute";
import { SEMUA_PERAN } from "@/lib/status";
import { buatTautan, telegramSiap } from "@/lib/telegram";
export const POST = rute({ peran: SEMUA_PERAN, skema: z.object({}) }, async ({ p }) => {
  if (!(await telegramSiap())) throw new Galat("Saluran Telegram sedang dimatikan.", 409);
  return { tautan: await buatTautan(p.id) };
});
export const DELETE = rute({ peran: SEMUA_PERAN, skema: z.object({}) }, async ({ p }) => {
  await db.telegram.deleteMany({ where: { pengguna_id: p.id } });
  await catatAudit(db, p, "Memutus Telegram", "pengguna", p.id);
});
