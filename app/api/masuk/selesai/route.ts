import { cookies } from "next/headers";
import { z } from "zod";
import { alamatIp, bolehMencoba } from "@/lib/batas-laju";
import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { bacaJson } from "@/lib/isi-permintaan";
import { aman, buatSesi, ingatPeramban, masukOtp, peminta } from "@/lib/masuk";
import { jawabGalat, periksaAsal } from "@/lib/rute";
import { BERANDA, NAMA_COOKIE } from "@/lib/sesi";

export async function POST(req: Request) {
  try {
    periksaAsal(req);
    if (!(await bolehMencoba(`masuk-ip:${alamatIp(req.headers)}`, 300, 15))) throw new Galat("Terlalu banyak percobaan. Coba lagi dalam 15 menit.", 429);
    const d = z.object({ email: z.string().max(200), kode: z.string().max(20) }).parse(await bacaJson(req, 4096));
    const p = await masukOtp.selesaikan(d.email, d.kode, await peminta(req));
    const s = await buatSesi(p.id);
    (await cookies()).set(NAMA_COOKIE, s.token, {
      httpOnly: true, sameSite: "lax", path: "/", expires: s.kedaluwarsa, secure: aman(),
    });
    await ingatPeramban(p.email);
    await catatAudit(db, p, "Masuk", "pengguna", p.id);
    return Response.json({ ke: BERANDA[p.peran] });
  } catch (e) {
    return jawabGalat(e);
  }
}
