import { PENULIS, simpanKajian, skemaKajian } from "@/lib/layanan/kajian";
import { transaksi } from "@/lib/layanan/permohonan";
import { rute } from "@/lib/rute";
export const PUT = rute({ peran: PENULIS, skema: skemaKajian }, ({ p, isi, params }) => transaksi((k) => simpanKajian(k, params.id, isi, p)));
