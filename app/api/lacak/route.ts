import { z } from "zod";
import { alamatIp, bolehMencoba, catatGagal, terlaluBanyakGagal } from "@/lib/batas-laju";
import { Galat } from "@/lib/galat";
import { bacaJson } from "@/lib/isi-permintaan";
import { rapikanKode } from "@/lib/kripto";
import { lacakPublik } from "@/lib/layanan/tampil";
import { ambilPengaturan } from "@/lib/pengaturan";
import { jawabGalat, periksaAsal } from "@/lib/rute";

const skema = z.object({ id_nadine: z.string().trim().min(1, "ID Nadine belum diisi.").max(40), kode: z.string().trim().min(1, "Kode verifikasi belum diisi.").max(40) });

export async function POST(req: Request) {
  try {
    periksaAsal(req);
    const atur = await ambilPengaturan("lacak");
    const jaga = async (kunci: string, maks: number) => {
      if (!(await bolehMencoba(kunci, maks, atur.jendela_menit))) throw new Galat(`Terlalu banyak percobaan. Coba lagi dalam ${atur.jendela_menit} menit.`, 429);
    };
    const ip = alamatIp(req.headers);
    await jaga(`lacak-ip:${ip}`, atur.per_ip);
    const d = skema.parse(await bacaJson(req, 4096));
    // Batas per ID berlaku untuk tiap alamat, supaya orang lain tidak bisa mengunci pemohon dari berkasnya sendiri.
    await jaga(`lacak-id:${d.id_nadine}:${ip}`, atur.per_id);
    // Penjaga terakhir terhadap tebakan dari banyak alamat sekaligus. Hanya tebakan salah yang dihitung.
    const semua = `lacak-gagal:${d.id_nadine}`;
    if (await terlaluBanyakGagal(semua, atur.per_id * 20, atur.jendela_menit)) throw new Galat(`Terlalu banyak percobaan. Coba lagi dalam ${atur.jendela_menit} menit.`, 429);
    const hasil = await lacakPublik(d.id_nadine, rapikanKode(d.kode));
    // Kalimatnya sama, baik ID maupun kodenya yang salah.
    if (!hasil) await catatGagal(semua);
    if (!hasil) throw new Galat("Permohonan tidak ditemukan. Periksa ID Nadine dan kode verifikasi pada email pendaftaran.", 404);
    return Response.json(hasil);
  } catch (e) {
    return jawabGalat(e);
  }
}
