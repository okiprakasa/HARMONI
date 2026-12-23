import { z } from "zod";
import { PENULIS } from "@/lib/layanan/kajian";
import { transaksi } from "@/lib/layanan/permohonan";
import { simpanCatatan, skemaCatatan, tarikSumber } from "@/lib/layanan/sumber";
import { rute } from "@/lib/rute";
export const PUT = rute({ peran: PENULIS, skema: skemaCatatan }, ({ p, isi, params }) => transaksi((k) => simpanCatatan(k, params.id, isi, p)));
/** Ditarik dari pustaka, tetapi catatannya tetap tersimpan. */
export const DELETE = rute({ peran: PENULIS, skema: z.object({}) }, ({ p, params }) => transaksi((k) => tarikSumber(k, "catatan", params.id, p)));
