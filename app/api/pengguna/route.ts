import { catatAudit } from "@/lib/audit";
import { transaksi } from "@/lib/layanan/permohonan";
import { skemaPengguna } from "@/lib/layanan/pengguna";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["admin"], skema: skemaPengguna }, ({ p, isi }) =>
  transaksi(async (k) => {
    const u = await k.pengguna.create({ data: isi });
    await catatAudit(k, p, "Menambah pengguna", "pengguna", u.id, null, isi);
  }),
);
