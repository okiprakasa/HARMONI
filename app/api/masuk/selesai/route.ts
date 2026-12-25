import { z } from "zod";
import { alamatIp, bolehMencoba } from "@/lib/batas-laju";
import { Galat } from "@/lib/galat";
import { bacaJson } from "@/lib/isi-permintaan";
import { authenticatorAktif } from "@/lib/layanan/authenticator";
import { bukaSesi, masukOtp, peminta, tungguAuthenticator } from "@/lib/masuk";
import { jawabGalat, periksaAsal } from "@/lib/rute";

export async function POST(req: Request) {
  try {
    periksaAsal(req);
    if (!(await bolehMencoba(`masuk-ip:${alamatIp(req.headers)}`, 300, 15))) throw new Galat("Terlalu banyak percobaan. Coba lagi dalam 15 menit.", 429);
    const d = z.object({ email: z.string().max(200), kode: z.string().max(20) }).parse(await bacaJson(req, 4096));
    const dari = await peminta(req), p = await masukOtp.selesaikan(d.email, d.kode, dari);
    if (await authenticatorAktif(p.id)) {
      await tungguAuthenticator(p.email, dari);
      return Response.json({ lanjut: "authenticator" });
    }
    return Response.json(await bukaSesi(p, "email"));
  } catch (e) {
    return jawabGalat(e);
  }
}
