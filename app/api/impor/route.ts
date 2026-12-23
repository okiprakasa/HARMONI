import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { bacaFormulir } from "@/lib/isi-permintaan";
import { imporExcel } from "@/lib/layanan/impor";
import { jawabGalat, periksaAsal } from "@/lib/rute";
import { ambilPengguna } from "@/lib/sesi";

export async function POST(req: Request) {
  try {
    periksaAsal(req);
    const p = await ambilPengguna();
    if (!p) throw new Galat("Sesi Anda sudah berakhir. Masuk kembali untuk melanjutkan.", 401);
    if (p.peran !== "tu") throw new Galat("Hanya TU yang bisa mengimpor data awal.", 403);
    const f = await bacaFormulir(req, 5);
    const berkas = f.get("berkas");
    if (!(berkas instanceof File) || !berkas.size) throw new Galat("Berkas Excel belum dipilih.", 422, "berkas");
    const simpan = f.get("simpan") === "ya";
    const hasil = await imporExcel(Buffer.from(await berkas.arrayBuffer()), p, simpan);
    if (simpan) await catatAudit(db, p, "Mengimpor data awal", "impor", null, null, { baris: hasil.length, bermasalah: hasil.filter((h) => h.masalah).length });
    return Response.json({ simpan, hasil });
  } catch (e) {
    return jawabGalat(e);
  }
}
