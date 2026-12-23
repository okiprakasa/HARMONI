import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/lib/generated/prisma/client";

const g = globalThis as unknown as { harmoniDb?: PrismaClient };
export const db = (g.harmoniDb ??= new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL, max: 10,
    // Kueri yang macet dihentikan, supaya tidak menahan semua koneksi. Penggunanya mendapat pesan galat, bukan halaman yang menggantung.
    connectionTimeoutMillis: 5_000, statement_timeout: 20_000, idle_in_transaction_session_timeout: 60_000,
  }),
}));
/** Koneksi biasa atau koneksi di dalam transaksi. */
export type Koneksi = Prisma.TransactionClient;
export type { Prisma };
export const DbNull = Prisma.DbNull;
