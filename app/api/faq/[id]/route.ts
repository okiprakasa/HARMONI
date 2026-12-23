import { simpanFaq, skemaFaq } from "@/lib/layanan/faq";
import { transaksi } from "@/lib/layanan/permohonan";
import { rute } from "@/lib/rute";
export const PUT = rute({ peran: ["pelaksana", "kasi", "kasubdit"], skema: skemaFaq }, ({ p, isi, params }) => transaksi((k) => simpanFaq(k, params.id, isi, p)));
