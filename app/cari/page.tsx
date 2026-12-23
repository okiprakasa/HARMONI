import type { Metadata } from "next";
import { KotakCari } from "@/komponen/kotak-cari";
import { cari } from "@/lib/layanan/tampil";
import { wajibPeran } from "@/lib/sesi";
import { KLASBAR } from "@/lib/status";
export const metadata: Metadata = { title: "Cari" };
export default async function Cari() {
  const p = await wajibPeran(...KLASBAR, "ptsp");
  return <div className="tumpuk"><h1 className="sr">Cari</h1><KotakCari awal={await cari("", p, 15)} bantu="ID Nadine, nama perusahaan, nama barang, atau nomor PKSI. Hasil muncul saat Anda mengetik." /></div>;
}
