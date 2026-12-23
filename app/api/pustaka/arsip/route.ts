import { Galat } from "@/lib/galat";
import { bacaFormulir } from "@/lib/isi-permintaan";
import { unggahArsip } from "@/lib/layanan/arsip";
import { bolehMenulis } from "@/lib/layanan/kajian";
import { pindaiSegera } from "@/lib/pekerjaan";
import { ambilPengaturan } from "@/lib/pengaturan";
import { jawabGalat, periksaAsal } from "@/lib/rute";
import { ambilPengguna } from "@/lib/sesi";

export async function POST(req: Request) {
  try {
    periksaAsal(req);
    const p = await ambilPengguna();
    if (!p) throw new Galat("Sesi Anda sudah berakhir. Masuk kembali untuk melanjutkan.", 401);
    if (!bolehMenulis(p)) throw new Galat("Peran Anda tidak berhak mengunggah berkas arsip.", 403);
    const f = await bacaFormulir(req, (await ambilPengaturan("berkas")).maks_mb), berkas = f.get("berkas");
    if (!(berkas instanceof File)) throw new Galat("Berkas belum dipilih.", 422, "berkas");
    const h = await unggahArsip(p, berkas, String(f.get("kajian_id") ?? "") || null);
    await pindaiSegera(h.id);
    return Response.json(h);
  } catch (e) {
    return jawabGalat(e);
  }
}
