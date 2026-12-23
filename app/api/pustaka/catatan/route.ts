import { PENULIS } from "@/lib/layanan/kajian";
import { transaksi } from "@/lib/layanan/permohonan";
import { simpanCatatan, skemaCatatan } from "@/lib/layanan/sumber";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: PENULIS, skema: skemaCatatan }, ({ p, isi }) => transaksi((k) => simpanCatatan(k, null, isi, p)));
