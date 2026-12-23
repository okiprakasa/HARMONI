import { z } from "zod";
import { PENULIS } from "@/lib/layanan/kajian";
import { transaksi } from "@/lib/layanan/permohonan";
import { simpanRujukan, skemaRujukan, tarikSumber } from "@/lib/layanan/sumber";
import { rute } from "@/lib/rute";
export const PUT = rute({ peran: PENULIS, skema: skemaRujukan }, ({ p, isi, params }) => transaksi((k) => simpanRujukan(k, params.id, isi, p)));
/** Ditarik dari pustaka, tetapi catatannya tetap tersimpan. */
export const DELETE = rute({ peran: PENULIS, skema: z.object({}) }, ({ p, params }) => transaksi((k) => tarikSumber(k, "rujukan", params.id, p)));
