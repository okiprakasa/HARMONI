import { db } from "./db";

/** Benar bila masih di bawah batas. Setiap panggilan yang lolos dihitung satu percobaan. */
export async function bolehMencoba(kunci: string, maks: number, menit: number): Promise<boolean> {
  const sejak = new Date(Date.now() - menit * 60_000);
  return db.$transaction(async (k) => {
    // Kunci penasihat mencegah banyak permintaan serentak melewati batas.
    await k.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${kunci}))`;
    if ((await k.batas_laju.count({ where: { kunci, waktu: { gt: sejak } } })) >= maks) return false;
    await k.batas_laju.create({ data: { kunci } });
    return true;
  });
}

/** Alamat terakhir pada X-Forwarded-For ditulis oleh proksi terdekat, sehingga tidak bisa dipalsukan pengirim. */
export const alamatIp = (h: Headers) => h.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "tidak-diketahui";
