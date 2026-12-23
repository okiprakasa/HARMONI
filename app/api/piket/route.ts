import { transaksi } from "@/lib/layanan/permohonan";
import { simpanPiket, skemaPiket } from "@/lib/layanan/tiket";
import { rute } from "@/lib/rute";
export const PUT = rute({ peran: ["kasi"], skema: skemaPiket }, ({ p, isi }) => transaksi((k) => simpanPiket(k, isi.hari, p)));
