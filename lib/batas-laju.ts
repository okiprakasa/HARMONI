import { db } from "./db";

const hitung = (kunci: string, menit: number, k: Pick<typeof db, "batas_laju"> = db) => k.batas_laju.count({ where: { kunci, waktu: { gt: new Date(Date.now() - menit * 60_000) } } });

/** Benar bila masih di bawah batas. Setiap panggilan yang lolos dihitung satu percobaan. */
export async function bolehMencoba(kunci: string, maks: number, menit: number): Promise<boolean> {
  return db.$transaction(async (k) => {
    // Kunci penasihat mencegah banyak permintaan serentak melewati batas.
    await k.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${kunci}))`;
    if ((await hitung(kunci, menit, k)) >= maks) return false;
    await k.batas_laju.create({ data: { kunci } });
    return true;
  });
}
/** Hanya percobaan yang gagal yang dihitung, supaya pemakai yang benar tidak ikut terkunci oleh hitungannya sendiri. */
export const terlaluBanyakGagal = async (kunci: string, maks: number, menit: number) => (await hitung(kunci, menit)) >= maks;
export const catatGagal = (kunci: string) => db.batas_laju.create({ data: { kunci } });

/**
 * Alamat terakhir pada X-Forwarded-For ditulis oleh proksi terdekat, sehingga tidak bisa dipalsukan pengirim.
 * Satu pelanggan IPv6 memegang satu blok /64, jadi seluruh blok itu dihitung sebagai satu alamat.
 */
export function alamatIp(h: Headers): string {
  const ip = h.get("x-forwarded-for")?.split(",").at(-1)?.trim().toLowerCase() || "tidak-diketahui";
  if (!ip.includes(":") || ip.includes(".")) return ip.replace(/^::ffff:/, "");
  const [depan = "", belakang] = ip.split("::"), a = depan.split(":").filter(Boolean), b = (belakang ?? "").split(":").filter(Boolean);
  const utuh = belakang === undefined ? a : [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return `${utuh.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}
