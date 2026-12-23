import { transaksi } from "@/lib/layanan/permohonan";
import { simpanPadanan, skemaPadanan } from "@/lib/layanan/sumber";
import { susunUlangSegera } from "@/lib/pekerjaan";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["pelaksana", "kasi", "admin"], skema: skemaPadanan }, async ({ p, isi }) => { await transaksi((k) => simpanPadanan(k, null, isi, p)); await susunUlangSegera(); });
