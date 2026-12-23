import { catatAudit } from "@/lib/audit";
import { Galat } from "@/lib/galat";
import { transaksi } from "@/lib/layanan/permohonan";
import { skemaPengguna } from "@/lib/layanan/pengguna";
import { rute } from "@/lib/rute";
export const PUT = rute({ peran: ["admin"], skema: skemaPengguna }, ({ p, isi, params }) =>
  transaksi(async (k) => {
    const lama = await k.pengguna.findUnique({ where: { id: params.id } });
    if (!lama || lama.peran === "importir") throw new Galat("Pengguna tidak ditemukan.", 404);
    if (lama.id === p.id && (!isi.aktif || isi.peran !== "admin")) throw new Galat("Anda tidak bisa mencabut akses admin milik sendiri. Minta admin lain melakukannya.", 422);
    await k.pengguna.update({ where: { id: lama.id }, data: isi });
    if (!isi.aktif || isi.email !== lama.email) await k.sesi.deleteMany({ where: { pengguna_id: lama.id } });
    const { nama, email, peran, seksi, aktif } = lama;
    await catatAudit(k, p, "Mengubah pengguna", "pengguna", lama.id, { nama, email, peran, seksi, aktif }, isi);
  }),
);
