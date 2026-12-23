import { z } from "zod";
import { transaksi } from "@/lib/layanan/permohonan";
import { selesaikanTiket } from "@/lib/layanan/tiket";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["ptsp"], skema: z.object({}) }, ({ p, params }) => transaksi((k) => selesaikanTiket(k, params.id, p)));
