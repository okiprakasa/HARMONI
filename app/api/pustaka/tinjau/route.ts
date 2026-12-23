import { skemaTinjau, tandaiTinjau } from "@/lib/layanan/kajian";
import { transaksi } from "@/lib/layanan/permohonan";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["admin", "kasi"], skema: skemaTinjau }, ({ p, isi }) => transaksi((k) => tandaiTinjau(k, isi, p)));
