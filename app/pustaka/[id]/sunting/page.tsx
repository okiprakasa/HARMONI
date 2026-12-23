import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FormKajian } from "@/komponen/form-kajian";
import { db } from "@/lib/db";
import { PENULIS, uuidSah } from "@/lib/layanan/kajian";
import { rapiPos } from "@/lib/pustaka/aturan";
import { wajibPeran } from "@/lib/sesi";
import { hariIni, isiAtauNull } from "@/lib/waktu";
export const metadata: Metadata = { title: "Sunting lembar kajian" };
export default async function Sunting({ params }: { params: Promise<{ id: string }> }) {
  await wajibPeran(...PENULIS);
  const { id } = await params;
  const d = uuidSah(id) ? await db.kajian.findFirst({ where: { id, dibatalkan_pada: null }, include: { pos: { orderBy: { urutan: "asc" } }, permohonan: { select: { id_nadine: true } } } }) : null;
  if (!d) notFound();
  const { nama_barang, bentuk, komposisi, fungsi, proses, kemasan, nomor_pksi, kumhs, catatan_pos, nomor_shpib, data_teknis, titik_kritis, mudah_keliru } = d;
  return (
    <div className="tumpuk" style={{ maxWidth: 860 }}>
      <h1>Sunting lembar kajian</h1>
      <FormKajian hariIni={hariIni()} awal={{
        id, versi: d.diubah_pada.toISOString(), tertaut: d.permohonan?.id_nadine, diperiksa: Boolean(d.diperiksa_pada),
        isi: { nama_barang, bentuk, komposisi, fungsi, proses, kemasan, nomor_pksi, kumhs, catatan_pos, nomor_shpib, data_teknis, titik_kritis, mudah_keliru, tanggal_pksi: isiAtauNull(d.tanggal_pksi), pos_tarif: d.pos_tarif && rapiPos(d.pos_tarif) },
        pos: d.pos.map((x) => ({ pos: rapiPos(x.pos), uraian: x.uraian ?? "", dipilih: x.dipilih, alasan: x.alasan })),
      }} />
    </div>
  );
}
