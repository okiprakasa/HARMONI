import { Galat } from "@/lib/galat";
import { bacaFormulir } from "@/lib/isi-permintaan";
import { periksaBerkas } from "@/lib/layanan/dokumen";
import { ambilPengaturan } from "@/lib/pengaturan";
import { pindai } from "@/lib/pindai";
import { bacaTeks } from "@/lib/pustaka/baca-berkas";
import { bacaPermohonan, bacaSurat } from "@/lib/pustaka/formulir";
import { bacaIsiNaskah } from "@/lib/pustaka/topik";
import { jawabGalat, periksaAsal } from "@/lib/rute";
import { ambilPengguna } from "@/lib/sesi";

/** Formulir dan kepala surat selalu ada di halaman awal. Membaca sisanya hanya memperlambat. */
const HALAMAN = 3, SEKALIGUS = 2;
/** Tindak lanjut di hasil rapat biasanya ada di halaman tengah atau akhir. */
const HALAMAN_TOPIK = 8;
const g = globalThis as { harmoniMembaca?: number };

/** Membaca berkas untuk mengisi formulir. Berkasnya tidak disimpan, dan dibaca di server ini tanpa layanan luar. */
export async function POST(req: Request) {
  try {
    periksaAsal(req);
    const p = await ambilPengguna();
    if (!p) throw new Galat("Sesi Anda sudah berakhir. Masuk kembali untuk melanjutkan.", 401);
    if (!["tu", "pelaksana", "kasi"].includes(p.peran)) throw new Galat("Peran Anda tidak berhak melakukan tindakan ini.", 403);
    if ((g.harmoniMembaca ?? 0) >= SEKALIGUS) throw new Galat("Server sedang membaca berkas lain. Coba lagi sebentar lagi, atau isi sendiri.", 429);
    g.harmoniMembaca = (g.harmoniMembaca ?? 0) + 1;
    try {
      const f = await bacaFormulir(req, (await ambilPengaturan("berkas")).maks_mb), berkas = f.get("berkas"), untuk = f.get("untuk");
      if (!(berkas instanceof File)) throw new Galat("Berkas belum dipilih.", 422, "berkas");
      const { isi, mime } = await periksaBerkas(berkas);
      const aman = await pindai(isi).catch(() => { throw new Galat("Pemindai antivirus belum siap, jadi berkas belum bisa dibaca. Isi sendiri dulu, atau coba lagi nanti.", 503); });
      if (aman !== "bersih") throw new Galat("Berkas ini ditahan karena terdeteksi berbahaya. Jangan dibuka, dan laporkan ke pengelola server.", 422);
      const { teks, ocr, terpotong } = await bacaTeks(isi, mime, untuk === "topik" ? HALAMAN_TOPIK : HALAMAN).catch(() => { throw new Galat("Isi berkas tidak terbaca. Coba berkas lain, atau isi sendiri.", 422); });
      if (untuk === "topik") {
        if (p.peran === "tu") throw new Galat("Peran Anda tidak berhak melakukan tindakan ini.", 403);
        const n = bacaIsiNaskah(teks);
        if (n.tertutup) throw new Galat("Naskah ini bersifat rahasia atau terbatas, jadi isinya tidak dibaca dan tidak disimpan.", 422);
        return Response.json({ isi: bacaSurat(teks), naskah: n, ocr, terpotong });
      }
      return Response.json({ isi: untuk === "permohonan" ? bacaPermohonan(teks) : bacaSurat(teks), ocr });
    } finally {
      g.harmoniMembaca!--;
    }
  } catch (e) {
    return jawabGalat(e);
  }
}
