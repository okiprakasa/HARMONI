import { transaksi } from "@/lib/layanan/permohonan";
import { PEMAKAI_TOPIK, skemaTempel, tempelTopik } from "@/lib/layanan/topik";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: PEMAKAI_TOPIK, skema: skemaTempel }, ({ p, isi }) => transaksi((k) => tempelTopik(k, isi, p)));
