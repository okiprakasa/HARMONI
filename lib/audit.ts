import type { Koneksi, Prisma } from "./db";

export type Pelaku = { id: string | null; nama: string };
export const SISTEM: Pelaku = { id: null, nama: "Sistem" };

/** NPWP dan kode verifikasi tidak boleh masuk ke `sebelum` atau `sesudah`. */
export function catatAudit(
  k: Koneksi, pelaku: Pelaku, tindakan: string, objek: string, objek_id: string | null, sebelum?: object | null, sesudah?: object | null,
) {
  return k.log_audit.create({
    data: {
      pelaku_id: pelaku.id, pelaku: pelaku.nama, tindakan, objek, objek_id,
      sebelum: (sebelum ?? undefined) as Prisma.InputJsonValue | undefined,
      sesudah: (sesudah ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });
}
