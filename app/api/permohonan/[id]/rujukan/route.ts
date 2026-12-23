import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { Galat } from "@/lib/galat";
import { pegangBerkas, transaksi } from "@/lib/layanan/permohonan";
import { wajib } from "@/lib/layanan/skema";
import { rute } from "@/lib/rute";

const skema = z.object({ id_nadine: z.string().trim().regex(/^\d{4,20}$/, "ID Nadine harus berupa angka, 4 sampai 20 digit."), keterangan: wajib("Keterangan naskah", 200) });
export const POST = rute({ peran: ["tu", "pelaksana", "kasi"], skema }, ({ p, isi, params }) =>
  transaksi(async (k) => {
    const b = await k.permohonan.findFirst({ where: { id: params.id, dibatalkan_pada: null } });
    if (!b) throw new Galat("Permohonan tidak ditemukan atau sudah dibatalkan.", 404);
    if (p.peran !== "tu" && !pegangBerkas(p, b)) throw new Galat("Berkas ini tidak berada pada Anda atau seksi Anda, sehingga tidak bisa diubah.", 403);
    await k.rujukan_nadine.create({ data: { permohonan_id: b.id, ...isi } });
    await catatAudit(k, p, "Menambah ID Nadine rujukan", "permohonan", b.id, null, isi);
  }),
);
