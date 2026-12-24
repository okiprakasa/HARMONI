import { transaksi } from "@/lib/layanan/permohonan";
import { buatTopik, PEMAKAI_TOPIK, skemaTopik } from "@/lib/layanan/topik";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: PEMAKAI_TOPIK, skema: skemaTopik }, ({ p, isi }) => transaksi((k) => buatTopik(k, isi, p)));
