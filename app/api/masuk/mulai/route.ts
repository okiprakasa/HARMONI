import { z } from "zod";
import { bacaJson } from "@/lib/isi-permintaan";
import { masukOtp, peminta } from "@/lib/masuk";
import { jawabGalat, periksaAsal } from "@/lib/rute";

export async function POST(req: Request) {
  try {
    periksaAsal(req);
    const { email } = z.object({ email: z.email("Alamat email tidak lengkap.").max(200) }).parse(await bacaJson(req, 4096));
    await masukOtp.mulai(email, await peminta(req));
    return Response.json({ ok: true });
  } catch (e) {
    return jawabGalat(e);
  }
}
