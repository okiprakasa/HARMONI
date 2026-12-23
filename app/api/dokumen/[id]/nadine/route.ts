import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { Galat } from "@/lib/galat";
import { transaksi } from "@/lib/layanan/permohonan";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["tu"], skema: z.object({}) }, ({ p, params }) =>
  transaksi(async (k) => {
    const { count } = await k.dokumen.updateMany({ where: { id: params.id, dicatat_di_nadine: false, dibatalkan_pada: null, status_pindai: "bersih" }, data: { dicatat_di_nadine: true } });
    if (!count) throw new Galat("Dokumen ini sudah dicatat, ditarik, atau belum selesai dipindai. Muat ulang halaman.", 409);
    await catatAudit(k, p, "Mencatat dokumen di Nadine", "dokumen", params.id);
  }),
);
