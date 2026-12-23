import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { Galat } from "@/lib/galat";
import { transaksi } from "@/lib/layanan/permohonan";
import { tanggal } from "@/lib/layanan/skema";
import { rute } from "@/lib/rute";
import { hariIni, isiAtauNull, keDate } from "@/lib/waktu";
export const POST = rute({ peran: ["tu"], skema: z.object({ tanggal: tanggal("Tanggal hardcopy diterima") }) }, ({ p, isi, params }) =>
  transaksi(async (k) => {
    if (isi.tanggal > hariIni()) throw new Galat("Tanggal hardcopy diterima tidak boleh setelah hari ini.", 422, "tanggal");
    const b = await k.permohonan.findFirst({ where: { id: params.id, dibatalkan_pada: null }, select: { tanggal_hardcopy: true } });
    if (!b) throw new Galat("Permohonan tidak ditemukan atau sudah dibatalkan.", 404);
    await k.permohonan.update({ where: { id: params.id }, data: { tanggal_hardcopy: keDate(isi.tanggal) } });
    await catatAudit(k, p, "Mencatat hardcopy diterima", "permohonan", params.id, { tanggal: isiAtauNull(b.tanggal_hardcopy) }, { tanggal: isi.tanggal });
  }),
);
