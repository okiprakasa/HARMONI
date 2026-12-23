import { z } from "zod";
import { alamatIp, bolehMencoba } from "@/lib/batas-laju";
import { Galat } from "@/lib/galat";
import { rapikanKode } from "@/lib/kripto";
import { lacakPublik } from "@/lib/layanan/tampil";
import { ambilPengaturan } from "@/lib/pengaturan";
import { jawabGalat, periksaAsal } from "@/lib/rute";

const skema = z.object({ id_nadine: z.string().trim().min(1, "ID Nadine belum diisi.").max(40), kode: z.string().trim().min(1, "Kode verifikasi belum diisi.").max(40) });

export async function POST(req: Request) {
  try {
    periksaAsal(req);
    const d = skema.parse(await req.json().catch(() => ({})));
    const atur = await ambilPengaturan("lacak");
    const boleh =
      (await bolehMencoba(`lacak-ip:${alamatIp(req.headers)}`, atur.per_ip, atur.jendela_menit)) &&
      (await bolehMencoba(`lacak-id:${d.id_nadine}`, atur.per_id, atur.jendela_menit));
    if (!boleh) throw new Galat(`Terlalu banyak percobaan. Coba lagi dalam ${atur.jendela_menit} menit.`, 429);
    const hasil = await lacakPublik(d.id_nadine, rapikanKode(d.kode));
    // Kalimatnya sama, baik ID maupun kodenya yang salah.
    if (!hasil) throw new Galat("Permohonan tidak ditemukan. Periksa ID Nadine dan kode verifikasi pada email pendaftaran.", 404);
    return Response.json(hasil);
  } catch (e) {
    return jawabGalat(e);
  }
}
