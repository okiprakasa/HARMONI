import { z } from "zod";
import { cariPustaka, PEMBACA } from "@/lib/layanan/kajian";
import { rute } from "@/lib/rute";
// Memakai POST supaya kata yang dicari tidak tertinggal di catatan alamat server.
export const POST = rute({ peran: PEMBACA, skema: z.object({ q: z.string().trim().max(500) }) }, ({ isi }) => cariPustaka(isi.q));
