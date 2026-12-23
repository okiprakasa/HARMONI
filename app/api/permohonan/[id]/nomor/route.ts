import { z } from "zod";
import { perbaikiNomor, transaksi } from "@/lib/layanan/permohonan";
import { wajib } from "@/lib/layanan/skema";
import { rute } from "@/lib/rute";
export const PUT = rute({ peran: ["pelaksana", "kasi"], skema: z.object({ riwayat_id: z.uuid(), nomor: wajib("Nomor", 100) }) }, ({ p, isi, params }) => transaksi((k) => perbaikiNomor(k, params.id, isi.riwayat_id, isi.nomor, p)));
