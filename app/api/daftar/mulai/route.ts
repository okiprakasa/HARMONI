import { alamatIp, bolehMencoba } from "@/lib/batas-laju";
import { Galat } from "@/lib/galat";
import { bacaJson } from "@/lib/isi-permintaan";
import { peminta } from "@/lib/masuk";
import { mulaiDaftar, skemaDaftar } from "@/lib/layanan/importir";
import { jawabGalat, periksaAsal } from "@/lib/rute";

export async function POST(req: Request) {
  try {
    periksaAsal(req);
    if (!(await bolehMencoba(`daftar-ip:${alamatIp(req.headers)}`, 50, 15))) throw new Galat("Terlalu banyak percobaan. Coba lagi dalam 15 menit.", 429);
    const d = skemaDaftar.parse(await bacaJson(req, 16_384));
    await mulaiDaftar(d, await peminta(req));
    return Response.json({ ok: true });
  } catch (e) {
    return jawabGalat(e);
  }
}
