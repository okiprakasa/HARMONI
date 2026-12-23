import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/lib/generated/prisma/client";

const g = globalThis as unknown as { harmoniDb?: PrismaClient };
export const db = (g.harmoniDb ??= new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
}));
/** Koneksi biasa atau koneksi di dalam transaksi. */
export type Koneksi = Prisma.TransactionClient;
export type { Prisma };
export const DbNull = Prisma.DbNull;
