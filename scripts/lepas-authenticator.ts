// Untuk admin satu-satunya yang kehilangan HP dan kode cadangannya: tsx scripts/lepas-authenticator.ts alamat@email
import { catatAudit, SISTEM } from "@/lib/audit";
import { db } from "@/lib/db";
import { putusPerangkat } from "@/lib/layanan/pengguna";
import { transaksi } from "@/lib/layanan/permohonan";

const email = process.argv[2]?.trim().toLowerCase();
if (!email) { console.error("Tulis alamat emailnya: ./server/harmoni lepas-authenticator nama@alamat"); process.exit(1); }
const lepas = await transaksi(async (k) => {
  const p = await k.pengguna.findUnique({ where: { email } });
  if (!p || !(await k.authenticator.deleteMany({ where: { pengguna_id: p.id } })).count) return false;
  await putusPerangkat(k, p.id);
  await catatAudit(k, SISTEM, "Melepas authenticator dari server", "pengguna", p.id);
  return true;
});
console.log(lepas ? `Authenticator ${email} dilepas. Orangnya bisa masuk dengan kode email.` : `Tidak ada authenticator pada ${email}.`);
await db.$disconnect();
process.exit(lepas ? 0 : 1);
