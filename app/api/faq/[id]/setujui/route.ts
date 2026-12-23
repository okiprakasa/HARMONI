import { z } from "zod";
import { putuskanFaq } from "@/lib/layanan/faq";
import { transaksi } from "@/lib/layanan/permohonan";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["kasi", "kasubdit"], skema: z.object({ setuju: z.boolean() }) }, ({ p, isi, params }) => transaksi((k) => putuskanFaq(k, params.id, isi.setuju, p)));
