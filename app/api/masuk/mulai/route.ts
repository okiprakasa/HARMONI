import { z } from "zod";
import { alamatIp } from "@/lib/batas-laju";
import { masukOtp } from "@/lib/masuk";
import { jawabGalat, periksaAsal } from "@/lib/rute";

export async function POST(req: Request) {
  try {
    periksaAsal(req);
    const { email } = z.object({ email: z.email("Alamat email tidak lengkap.").max(200) }).parse(await req.json().catch(() => ({})));
    await masukOtp.mulai(email, alamatIp(req.headers));
    return Response.json({ ok: true });
  } catch (e) {
    return jawabGalat(e);
  }
}
