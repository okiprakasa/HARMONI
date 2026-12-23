import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["kasi", "kasubdit"], skema: z.object({}) }, async ({ p, params }) => {
  await db.faq.update({ where: { id: params.id }, data: { diarsipkan: new Date() } });
  await catatAudit(db, p, "Mengarsipkan FAQ", "faq", params.id);
});
