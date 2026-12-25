import { z } from "zod";
import { aktifkan, matikan, mulaiPasang } from "@/lib/layanan/authenticator";
import { rute } from "@/lib/rute";
import { SEMUA_PERAN } from "@/lib/status";

const kode = z.object({ kode: z.string().max(20) });
export const POST = rute({ peran: SEMUA_PERAN, skema: z.object({}) }, ({ p }) => mulaiPasang(p));
export const PUT = rute({ peran: SEMUA_PERAN, skema: kode }, ({ p, isi }) => aktifkan(p, isi.kode));
export const DELETE = rute({ peran: SEMUA_PERAN, skema: kode }, ({ p, isi }) => matikan(p, isi.kode));
