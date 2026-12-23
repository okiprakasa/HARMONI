// Membuat admin pertama di server yang masih kosong: tsx scripts/admin-pertama.ts "Nama" alamat@email
import { z } from "zod";
import { catatAudit, SISTEM } from "@/lib/audit";
import { db } from "@/lib/db";
import { transaksi } from "@/lib/layanan/permohonan";

const d = z.object({ nama: z.string().trim().min(3), email: z.email().transform((e) => e.toLowerCase()) }).safeParse({ nama: process.argv[2], email: process.argv[3] });
if (!d.success) { console.error('Tulis nama dan alamat emailnya: ./server/harmoni admin "Nama Lengkap" nama@alamat'); process.exit(1); }
const hasil = await transaksi(async (k) => {
  if (await k.pengguna.count({ where: { peran: "admin", aktif: true } })) return false;
  const p = await k.pengguna.create({ data: { ...d.data, peran: "admin" } });
  await catatAudit(k, SISTEM, "Membuat admin pertama dari server", "pengguna", p.id);
  return true;
});
console.log(hasil ? `Admin ${d.data.nama} dibuat. Masuk dengan kode yang dikirim ke emailnya.` : "Sudah ada admin yang aktif. Tambahkan admin lain dari halaman Pengaturan.");
await db.$disconnect();
process.exit(hasil ? 0 : 1);
