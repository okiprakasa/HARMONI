import { bolehMencoba } from "@/lib/batas-laju";
import { Galat } from "@/lib/galat";
import { bacaFormulir } from "@/lib/isi-permintaan";
import { unggah } from "@/lib/layanan/dokumen";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { pindaiSegera } from "@/lib/pekerjaan";
import { ambilPengaturan } from "@/lib/pengaturan";
import { jawabGalat, periksaAsal } from "@/lib/rute";
import { ambilPengguna } from "@/lib/sesi";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    periksaAsal(req);
    const p = await ambilPengguna();
    if (!p) throw new Galat("Sesi Anda sudah berakhir. Masuk kembali untuk melanjutkan.", 401);
    if (!["tu", "pelaksana", "kasi", "importir"].includes(p.peran)) throw new Galat("Peran Anda tidak berhak mengunggah dokumen.", 403);
    if (p.peran === "importir" && !(await bolehMencoba(`unggah:${p.id}`, 40, 60))) throw new Galat("Terlalu banyak unggahan dalam satu jam. Coba lagi nanti.", 429);
    const { maks_mb } = await ambilPengaturan("berkas");
    const f = await bacaFormulir(req, maks_mb);
    const berkas = f.get("berkas");
    if (!(berkas instanceof File)) throw new Galat("Berkas belum dipilih.", 422, "berkas");
    const d = await unggah(p, (await ctx.params).id, String(f.get("jenis") ?? ""), berkas);
    await pindaiSegera(d.id);
    void bangunkanAntrean();
    return Response.json({ id: d.id });
  } catch (e) {
    return jawabGalat(e);
  }
}
