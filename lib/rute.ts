import { NextResponse } from "next/server";
import { z, type ZodType } from "zod";
import type { Peran } from "@/lib/generated/prisma/enums";
import { Galat } from "./galat";
import { bacaJson } from "./isi-permintaan";
import { ambilPengguna, type PenggunaSesi } from "./sesi";

/** Permintaan yang mengubah data harus datang dari halaman HARMONI sendiri. */
export function periksaAsal(req: Request) {
  const asal = req.headers.get("origin");
  const situs = req.headers.get("sec-fetch-site");
  const tuan = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const cocok = asal ? URL.canParse(asal) && new URL(asal).host === tuan : situs === "same-origin";
  if (!cocok) throw new Galat("Permintaan ditolak karena tidak berasal dari HARMONI. Muat ulang halaman lalu coba lagi.", 403);
}

export function jawabGalat(e: unknown) {
  if (e instanceof Galat) return NextResponse.json({ galat: e.message, kolom: e.kolom }, { status: e.kode });
  if (e instanceof z.ZodError) {
    const i = e.issues[0];
    return NextResponse.json({ galat: i?.message ?? "Isian belum benar.", kolom: i?.path.join(".") }, { status: 422 });
  }
  // Isi permohonan tidak ikut dicatat. Hanya jenis galatnya.
  const g = e as { name?: string; code?: string; message?: string };
  if (g.code === "P2002") return NextResponse.json({ galat: "Data yang sama sudah tercatat. Periksa kembali nomor atau alamatnya." }, { status: 409 });
  console.error("Galat server:", g.name, g.code ?? "", process.env.NODE_ENV === "production" ? "" : e);
  return NextResponse.json({ galat: "Data belum tersimpan karena gangguan di server. Coba lagi sebentar lagi." }, { status: 500 });
}

type Konteks = { params: Promise<object> };

/** Pembungkus semua rute pegawai: asal permintaan, sesi, peran, lalu isi diperiksa di server. */
export function rute<S extends ZodType, P = { id: string }>(
  opsi: { peran: Peran[]; skema: S },
  kerjakan: (a: { p: PenggunaSesi; isi: z.output<S>; params: P; req: Request }) => Promise<unknown>,
) {
  return async (req: Request, ctx: Konteks) => {
    try {
      periksaAsal(req);
      const p = await ambilPengguna();
      if (!p) throw new Galat("Sesi Anda sudah berakhir. Masuk kembali untuk melanjutkan.", 401);
      if (!opsi.peran.includes(p.peran)) throw new Galat("Peran Anda tidak berhak melakukan tindakan ini.", 403);
      const isi = await opsi.skema.parseAsync(await bacaJson(req));
      const hasil = await kerjakan({ p, isi, params: (await ctx.params) as P, req });
      return hasil instanceof Response ? hasil : NextResponse.json(hasil ?? { ok: true });
    } catch (e) {
      return jawabGalat(e);
    }
  };
}
