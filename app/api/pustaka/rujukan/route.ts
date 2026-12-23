import { PENULIS } from "@/lib/layanan/kajian";
import { transaksi } from "@/lib/layanan/permohonan";
import { simpanRujukan, skemaRujukan } from "@/lib/layanan/sumber";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: PENULIS, skema: skemaRujukan }, ({ p, isi }) => transaksi((k) => simpanRujukan(k, null, isi, p)));
