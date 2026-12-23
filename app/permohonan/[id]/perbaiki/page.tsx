import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormPermohonan } from "@/komponen/form-permohonan";
import { db } from "@/lib/db";
import { daftarSeksi } from "@/lib/layanan/seksi";
import { wajibPeran } from "@/lib/sesi";
import { hariIni, isi, isiAtauNull } from "@/lib/waktu";
export const metadata: Metadata = { title: "Perbaiki data" };
export default async function Perbaiki({ params }: { params: Promise<{ id: string }> }) {
  await wajibPeran("tu");
  const { id } = await params;
  const b = /^[0-9a-f-]{36}$/.test(id) ? await db.permohonan.findFirst({ where: { id, dibatalkan_pada: null }, include: { importir: true, asal: true } }) : null;
  if (!b) notFound();
  const i = b.importir;
  return (
    <div className="tumpuk" style={{ maxWidth: 800 }}>
      <div className="rapat"><h1>Perbaiki data permohonan</h1><p className="redup">Perubahan tercatat di log audit. Bila ID Nadine atau email pemohon berubah, kode verifikasi baru dibuat dan kode lama tidak berlaku.</p></div>
      <FormPermohonan
        id={id} hariIni={hariIni()} seksi={await daftarSeksi()} adaNpwp={Boolean(i.npwp)} seksiTerkunci={b.pelaksana_id ? b.seksi : null}
        awal={{
          id_nadine: b.id_nadine, jenis: b.jenis, nomor_pksi_asal: b.asal?.nomor_pksi ?? b.nomor_pksi_asal, nomor_surat: b.nomor_surat, tanggal_surat: isiAtauNull(b.tanggal_surat), tanggal_diterima: isi(b.tanggal_diterima),
          tanggal_lengkap: isi(b.tanggal_lengkap), seksi: b.seksi, perusahaan: i.nama, alamat: i.alamat, telepon: i.telepon, email: i.email, nomor_identitas: i.nomor_identitas, nama_barang: b.nama_barang,
          merek: b.merek, data_pendukung: b.data_pendukung, pelabuhan: b.pelabuhan, pos_pendapat: b.pos_pendapat, uraian: b.uraian,
        }}
        centang={{ ada_contoh: b.ada_contoh, contoh_diminta: b.contoh_diminta, sedang_pib: b.sedang_pib, sedang_keberatan: b.sedang_keberatan }}
      />
    <p><Link href={`/permohonan/${id}`}>Kembali tanpa menyimpan</Link></p>
    </div>
  );
}
