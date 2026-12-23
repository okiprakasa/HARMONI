import { z } from "zod";
import { cari } from "@/lib/layanan/tampil";
import { rute } from "@/lib/rute";
import { KLASBAR } from "@/lib/status";

// Memakai POST supaya kata yang dicari tidak tertinggal di catatan alamat server.
export const POST = rute({ peran: [...KLASBAR, "ptsp"], skema: z.object({ q: z.string().trim().max(200) }) }, ({ p, isi }) => cari(isi.q, p));
