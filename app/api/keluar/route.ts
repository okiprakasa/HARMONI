import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { hashKode } from "@/lib/kripto";
import { jawabGalat, periksaAsal } from "@/lib/rute";
import { NAMA_COOKIE } from "@/lib/sesi";

export async function POST(req: Request) {
  try {
    periksaAsal(req);
    const toples = await cookies();
    const token = toples.get(NAMA_COOKIE)?.value;
    if (token) await db.sesi.deleteMany({ where: { token_hash: hashKode("sesi", token) } });
    toples.delete(NAMA_COOKIE);
    return Response.json({ ok: true });
  } catch (e) {
    return jawabGalat(e);
  }
}
