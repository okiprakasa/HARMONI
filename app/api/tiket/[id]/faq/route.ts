import { z } from "zod";
import { skemaFaq } from "@/lib/layanan/faq";
import { transaksi } from "@/lib/layanan/permohonan";
import { jadikanFaq } from "@/lib/layanan/tiket";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["pelaksana", "kasi", "kasubdit"], skema: skemaFaq.extend({ pesan_id: z.uuid("Jawaban tidak dikenali.") }) }, ({ p, isi: { pesan_id, ...d }, params }) => transaksi((k) => jadikanFaq(k, params.id, pesan_id, d, p)));
