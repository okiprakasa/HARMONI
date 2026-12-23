import { catatAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { alasanTertutup, jenisDokumenTerlihat } from "@/lib/layanan/dokumen";
import { penyimpanan } from "@/lib/penyimpanan";
import { jawabGalat } from "@/lib/rute";
import { ambilPengguna } from "@/lib/sesi";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const p = await ambilPengguna();
    if (!p) throw new Galat("Masuk lebih dulu untuk membuka dokumen.", 401);
    const jenis = await jenisDokumenTerlihat(p);
    if (!jenis.length) throw new Galat("Peran Anda tidak berhak membuka dokumen.", 403);
    const { id } = await ctx.params;
    const d = /^[0-9a-f-]{36}$/.test(id) ? await db.dokumen.findFirst({ where: { id, dibatalkan_pada: null } }) : null;
    if (!d || !jenis.includes(d.jenis)) throw new Galat("Dokumen tidak ditemukan.", 404);
    const tertutup = alasanTertutup(d, p);
    if (tertutup) throw new Galat(tertutup, 423);
    await catatAudit(db, p, "Mengunduh dokumen", "dokumen", d.id, null, { permohonan_id: d.permohonan_id, jenis: d.jenis });
    return new Response(penyimpanan.alir(d.kunci_simpan), {
      headers: {
        "Content-Type": d.tipe, "Content-Length": String(d.ukuran), "Cache-Control": "private, no-store",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(d.nama_berkas)}`,
        "Content-Security-Policy": "sandbox",
      },
    });
  } catch (e) {
    return jawabGalat(e);
  }
}
