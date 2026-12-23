import { z } from "zod";
import { rute } from "@/lib/rute";
import { transaksi, urungkan } from "@/lib/layanan/permohonan";
import { STATUS_PILIHAN } from "@/lib/layanan/skema";

export const POST = rute({ peran: ["tu", "pelaksana", "kasi"], skema: z.object({ dari: z.enum(STATUS_PILIHAN) }) }, ({ p, isi, params }) =>
  transaksi((k) => urungkan(k, params.id, isi.dari, p)),
);
