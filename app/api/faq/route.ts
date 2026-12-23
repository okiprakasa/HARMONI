import { simpanFaq, skemaFaq } from "@/lib/layanan/faq";
import { transaksi } from "@/lib/layanan/permohonan";
import { rute } from "@/lib/rute";
export const POST = rute({ peran: ["pelaksana", "kasi", "kasubdit"], skema: skemaFaq }, ({ p, isi }) => transaksi((k) => simpanFaq(k, null, isi, p)));
