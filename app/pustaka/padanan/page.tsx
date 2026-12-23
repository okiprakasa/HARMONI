import type { Metadata } from "next";
import Link from "next/link";
import { FormPadanan } from "@/komponen/aksi-pustaka";
import { SaringPadanan } from "@/komponen/saring-padanan";
import { db } from "@/lib/db";
import { wajibPeran } from "@/lib/sesi";
export const metadata: Metadata = { title: "Padanan istilah" };
export default async function Padanan() {
  const p = await wajibPeran("pelaksana", "kasi", "admin");
  const semua = await db.padanan_istilah.findMany({ orderBy: { istilah: "asc" } });
  return (
    <div className="tumpuk" style={{ maxWidth: 860 }}>
      <div className="baris antara"><h1>Padanan istilah</h1><FormPadanan /></div>
      <p>Kata yang artinya sama dianggap satu saat mencari, mengusulkan tag, dan menilai kemiripan.</p>
      <SaringPadanan semua={semua} hapus={p.peran !== "pelaksana"} />
      <p>{p.peran === "admin" ? <Link href="/pengaturan">Kembali ke pengaturan</Link> : <Link href="/pustaka">Kembali ke pustaka</Link>}</p>
    </div>
  );
}
