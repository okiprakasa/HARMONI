import { db } from "@/lib/db";
import { batasAmbilContoh, type AturanJam } from "@/lib/hari-kerja";
import { SELESAI } from "@/lib/status";
import { isi, tglPanjang } from "@/lib/waktu";
import { menungguKasi } from "./faq";

const PILIH = { id: true, id_nadine: true, nama_barang: true } as const;
export type KerjaTu = { id: string; id_nadine: string; nama_barang: string; perlu: string };

/** Yang masih menunggu TU, supaya tidak ada berkas lama yang terlewat. */
export async function kerjaTu() {
  const [disposisi, contoh, ambil, akun, dokumen] = await Promise.all([
    db.permohonan.findMany({ where: { dibatalkan_pada: null, OR: [{ status: "terdaftar" }, { status: "dalam_disposisi", seksi: null }] }, orderBy: { tanggal_diterima: "asc" }, take: 100, select: { ...PILIH, status: true } }),
    db.permohonan.findMany({ where: { dibatalkan_pada: null, ada_contoh: true, barang_contoh: null, status: { notIn: SELESAI } }, orderBy: { tanggal_diterima: "asc" }, take: 100, select: PILIH }),
    db.permohonan.findMany({ where: { dibatalkan_pada: null, status: { in: SELESAI }, contoh_diminta: true, barang_contoh: { tanggal_diambil: null } }, orderBy: { tanggal_diterima: "asc" }, take: 100, select: { ...PILIH, tanggal_pksi: true, tanggal_tolak: true, aturan_jam: true } }),
    db.pengajuan_akun.count({ where: { status: "menunggu" } }),
    db.dokumen.count({ where: { dicatat_di_nadine: false, dibatalkan_pada: null, status_pindai: { not: "terinfeksi" }, permohonan: { dibatalkan_pada: null } } }),
  ]);
  const berkas: KerjaTu[] = [
    ...disposisi.map(({ status, ...b }) => ({ ...b, perlu: status === "terdaftar" ? "Catat disposisi" : "Tentukan seksi tujuan" })),
    ...contoh.map((b) => ({ ...b, perlu: "Catat barang contoh yang diterima" })),
    ...ambil.map(({ tanggal_pksi, tanggal_tolak, aturan_jam, ...b }) => ({ ...b, perlu: `Barang contoh belum diambil, batas ${tglPanjang(batasAmbilContoh(isi((tanggal_pksi ?? tanggal_tolak)!), aturan_jam as unknown as AturanJam))}` })),
  ];
  return { berkas, akun, dokumen };
}
export const jumlahUsulanFaq = () => db.faq.count({ where: menungguKasi });
