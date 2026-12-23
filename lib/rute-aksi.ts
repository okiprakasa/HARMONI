import { Galat } from "./galat";
import { jawabGalat } from "./rute";

type Rute = (req: Request, ctx: { params: Promise<object> }) => Promise<Response>;
/** Satu alamat untuk beberapa tindakan pendek pada objek yang sama. Tiap tindakan tetap punya peran dan skemanya sendiri. */
export const pilihAksi = (daftar: Record<string, Rute>) => async (req: Request, ctx: { params: Promise<{ aksi: string }> }) => {
  const { aksi } = await ctx.params;
  return Object.hasOwn(daftar, aksi) ? daftar[aksi]!(req, ctx) : jawabGalat(new Galat("Tindakan ini tidak dikenal.", 404));
};
