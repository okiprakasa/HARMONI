import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { transaksi } from "@/lib/layanan/permohonan";
import { rute } from "@/lib/rute";
// Satu transaksi, supaya FAQ tidak pernah hilang dari layar tanpa tercatat siapa yang mengarsipkannya.
export const POST = rute({ peran: ["kasi", "kasubdit"], skema: z.object({}) }, ({ p, params }) => transaksi(async (k) => {
  await k.faq.update({ where: { id: params.id }, data: { diarsipkan: new Date() } });
  await catatAudit(k, p, "Mengarsipkan FAQ", "faq", params.id);
}));
