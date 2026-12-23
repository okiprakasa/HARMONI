import { z } from "zod";
import { rute } from "@/lib/rute";
import { gantiKode, transaksi } from "@/lib/layanan/permohonan";

export const POST = rute({ peran: ["tu", "ptsp"], skema: z.object({}) }, ({ p, params }) => transaksi((k) => gantiKode(k, params.id, p)));
