import { z } from "zod";
import { alamatIp, bolehMencoba } from "@/lib/batas-laju";
import { Galat } from "@/lib/galat";
import { selesaikanDaftar, skemaDaftar } from "@/lib/layanan/importir";
import { jawabGalat, periksaAsal } from "@/lib/rute";

export async function POST(req: Request) {
  try {
    periksaAsal(req);
    if (!(await bolehMencoba(`daftar-ip:${alamatIp(req.headers)}`, 50, 15))) throw new Galat("Terlalu banyak percobaan. Coba lagi dalam 15 menit.", 429);
    const { kode, ...d } = skemaDaftar.extend({ kode: z.string().max(20) }).parse(await req.json().catch(() => ({})));
    await selesaikanDaftar(d, kode);
    return Response.json({ ok: true });
  } catch (e) {
    return jawabGalat(e);
  }
}
