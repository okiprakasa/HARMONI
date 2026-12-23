import { z } from "zod";
import { ubahAkun } from "@/lib/layanan/importir";
import { transaksi } from "@/lib/layanan/permohonan";
import { rute } from "@/lib/rute";
export const PUT = rute({ peran: ["tu"], skema: z.object({ aktif: z.boolean() }) }, ({ p, isi, params }) => transaksi((k) => ubahAkun(k, params.id, isi.aktif, p)));
