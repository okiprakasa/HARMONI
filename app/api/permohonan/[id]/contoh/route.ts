import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { Galat } from "@/lib/galat";
import { transaksi } from "@/lib/layanan/permohonan";
import { tanggal, tanggalOpsional, wajib } from "@/lib/layanan/skema";
import { rute } from "@/lib/rute";
import { hariIni, isi as teks, keDate } from "@/lib/waktu";

const skema = z.object({
  tanggal_terima: tanggal("Tanggal terima barang contoh"), jumlah: wajib("Jumlah barang contoh", 200),
  contoh_diminta: z.boolean().default(false), tanggal_diambil: tanggalOpsional("Tanggal diambil"),
});
export const POST = rute({ peran: ["tu"], skema }, ({ p, isi, params }) =>
  transaksi(async (k) => {
    const b = await k.permohonan.findFirst({ where: { id: params.id, dibatalkan_pada: null } });
    if (!b) throw new Galat("Permohonan tidak ditemukan atau sudah dibatalkan.", 404);
    if (isi.tanggal_terima > hariIni() || (isi.tanggal_diambil ?? "") > hariIni()) throw new Galat("Tanggal tidak boleh setelah hari ini.", 422);
    if (isi.tanggal_diambil && isi.tanggal_diambil < isi.tanggal_terima) throw new Galat("Tanggal diambil tidak boleh sebelum tanggal terima.", 422, "tanggal_diambil");
    const data = { tanggal_terima: keDate(isi.tanggal_terima), jumlah: isi.jumlah, tanggal_diambil: isi.tanggal_diambil ? keDate(isi.tanggal_diambil) : null };
    const lama = await k.barang_contoh.findUnique({ where: { permohonan_id: b.id } });
    await k.barang_contoh.upsert({ where: { permohonan_id: b.id }, create: { permohonan_id: b.id, ...data }, update: data });
    await k.permohonan.update({ where: { id: b.id }, data: { ada_contoh: true, contoh_diminta: isi.contoh_diminta } });
    await catatAudit(k, p, "Mencatat barang contoh", "permohonan", b.id, lama && { tanggal_terima: teks(lama.tanggal_terima), jumlah: lama.jumlah }, isi);
  }),
);
