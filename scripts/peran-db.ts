// Membuat peran basis data untuk aplikasi: boleh membaca dan mengisi data, tidak boleh mengubah susunan tabel atau log audit.
import { db } from "@/lib/db";
const sandi = process.env.SANDI_DB_APLIKASI ?? "";
// Hanya huruf dan angka, karena sandinya ditulis langsung ke dalam perintah dan alamat basis data.
if (!/^[A-Za-z0-9]{24,}$/.test(sandi)) throw new Error("SANDI_DB_APLIKASI harus huruf dan angka, paling sedikit 24.");
const ada = await db.$queryRaw<unknown[]>`SELECT 1 FROM pg_roles WHERE rolname = 'harmoni_app'`;
for (const q of [
  `${ada.length ? "ALTER" : "CREATE"} ROLE harmoni_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '${sandi}'`,
  "REVOKE ALL ON SCHEMA public FROM PUBLIC",
  "GRANT USAGE ON SCHEMA public TO harmoni_app",
  "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO harmoni_app",
  "GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO harmoni_app",
  "REVOKE UPDATE, DELETE ON log_audit FROM harmoni_app",
  "REVOKE ALL ON _prisma_migrations FROM harmoni_app",
  // Antrean pekerjaan mengurus skemanya sendiri.
  "CREATE SCHEMA IF NOT EXISTS pgboss AUTHORIZATION harmoni_app",
]) await db.$executeRawUnsafe(q);
await db.$disconnect();
console.log("Peran basis data aplikasi siap.");
