import { catatAudit } from "@/lib/audit";
import { Galat } from "@/lib/galat";
import { bacaDaftarPengguna, skemaBanyakPengguna } from "@/lib/layanan/pengguna";
import { transaksi } from "@/lib/layanan/permohonan";
import { rute } from "@/lib/rute";

/** Semua baris tersimpan bersama, atau tidak satu pun, supaya daftar yang diperbaiki bisa langsung ditempel ulang. */
export const POST = rute({ peran: ["admin"], skema: skemaBanyakPengguna }, ({ p, isi }) =>
  transaksi(async (k) => {
    const baru = bacaDaftarPengguna(isi);
    const ada = await k.pengguna.findMany({ where: { email: { in: baru.map((b) => b.email) } }, select: { email: true } });
    if (ada.length) throw new Galat(`Sudah punya akun: ${ada.map((a) => a.email).join(", ")}. Hapus baris itu dari daftar, lalu simpan lagi.`, 409, "daftar");
    for (const b of baru) {
      const u = await k.pengguna.create({ data: b });
      await catatAudit(k, p, "Menambah pengguna", "pengguna", u.id, null, b);
    }
    return { ditambah: baru.length };
  }),
);
