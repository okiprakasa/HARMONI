import { z } from "zod";
import { transaksi } from "@/lib/layanan/permohonan";
import { hapusPadanan, simpanPadanan, skemaPadanan } from "@/lib/layanan/sumber";
import { susunUlangSegera } from "@/lib/pekerjaan";
import { rute } from "@/lib/rute";
export const PUT = rute({ peran: ["pelaksana", "kasi", "admin"], skema: skemaPadanan }, async ({ p, isi, params }) => { await transaksi((k) => simpanPadanan(k, params.id, isi, p)); await susunUlangSegera(); });
export const DELETE = rute({ peran: ["kasi", "admin"], skema: z.object({}) }, async ({ p, params }) => { await transaksi((k) => hapusPadanan(k, params.id, p)); await susunUlangSegera(); });
