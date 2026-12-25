import { z } from "zod";
import { alamatIp, bolehMencoba } from "@/lib/batas-laju";
import { Galat } from "@/lib/galat";
import { bacaJson } from "@/lib/isi-permintaan";
import { bukaSesi, peminta, selesaikanAuthenticator } from "@/lib/masuk";
import { jawabGalat, periksaAsal } from "@/lib/rute";

/** Langkah kedua, hanya setelah kode email benar di peramban yang sama. */
export async function POST(req: Request) {
  try {
    periksaAsal(req);
    if (!(await bolehMencoba(`masuk-ip:${alamatIp(req.headers)}`, 300, 15))) throw new Galat("Terlalu banyak percobaan. Coba lagi dalam 15 menit.", 429);
    const d = z.object({ email: z.string().max(200), kode: z.string().max(20) }).parse(await bacaJson(req, 4096));
    const { p, cara } = await selesaikanAuthenticator(d.email, d.kode, await peminta(req));
    return Response.json(await bukaSesi(p, cara));
  } catch (e) {
    return jawabGalat(e);
  }
}
