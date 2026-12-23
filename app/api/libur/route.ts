import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { transaksi } from "@/lib/layanan/permohonan";
import { tanggal, wajib } from "@/lib/layanan/skema";
import { rute } from "@/lib/rute";
import { keDate } from "@/lib/waktu";

const skema = z.object({ tanggal: tanggal("Tanggal libur"), keterangan: wajib("Keterangan", 200), jenis: z.enum(["nasional", "cuti_bersama"]) });
export const POST = rute({ peran: ["admin"], skema }, ({ p, isi }) =>
  transaksi(async (k) => {
    await k.hari_libur.create({ data: { ...isi, tanggal: keDate(isi.tanggal) } });
    await catatAudit(k, p, "Menambah hari libur", "hari_libur", isi.tanggal, null, isi);
  }),
);
export const DELETE = rute({ peran: ["admin"], skema: z.object({ tanggal: tanggal("Tanggal libur") }) }, ({ p, isi }) =>
  transaksi(async (k) => {
    const h = await k.hari_libur.delete({ where: { tanggal: keDate(isi.tanggal) } });
    await catatAudit(k, p, "Menghapus hari libur", "hari_libur", isi.tanggal, { keterangan: h.keterangan, jenis: h.jenis }, null);
  }),
);
