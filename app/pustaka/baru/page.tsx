import type { Metadata } from "next";
import { FormKajian } from "@/komponen/form-kajian";
import { PENULIS } from "@/lib/layanan/kajian";
import { wajibPeran } from "@/lib/sesi";
import { hariIni } from "@/lib/waktu";
export const metadata: Metadata = { title: "Lembar kajian baru" };
export default async function Baru() {
  await wajibPeran(...PENULIS);
  return <div className="tumpuk" style={{ maxWidth: 860 }}><div className="rapat"><h1>Lembar kajian baru</h1><p>Untuk permohonan yang sudah ada di HARMONI, buat lembarnya dari halaman permohonan supaya nomor dan posnya ikut terbaca.</p></div><FormKajian awal={{ isi: {}, pos: [] }} hariIni={hariIni()} /></div>;
}
