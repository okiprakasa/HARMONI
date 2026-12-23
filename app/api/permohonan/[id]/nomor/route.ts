import { z } from "zod";
import { perbaikiNomor, transaksi } from "@/lib/layanan/permohonan";
import { opsional, tanggalOpsional, wajib } from "@/lib/layanan/skema";
import { rute } from "@/lib/rute";
export const PUT = rute({ peran: ["pelaksana", "kasi"], skema: z.object({ riwayat_id: z.uuid(), nomor: wajib("Nomor", 100), tanggal: tanggalOpsional("Tanggal PKSI"), pos_tetap: opsional(20) }) }, ({ p, isi, params }) => transaksi((k) => perbaikiNomor(k, params.id, isi, p)));
