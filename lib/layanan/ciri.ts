import type { Koneksi, Prisma } from "@/lib/db";
import { ciriDari, istilahDalam, ratakan, rapiPos, type Padanan } from "@/lib/pustaka/aturan";

export const ambilPadanan = (k: Koneksi): Promise<Padanan[]> => k.padanan_istilah.findMany({ select: { jenis: true, istilah: true, padanan: true }, orderBy: { istilah: "asc" } });
/** Berkas arsip milik kajian, dan berkas permohonan yang memang dibaca untuk kajiannya. */
export const dokumenKajian = (d: { id: string; permohonan_id: string | null }): Prisma.dokumenWhereInput => ({
  dibatalkan_pada: null, OR: [{ kajian_id: d.id }, ...(d.permohonan_id ? [{ permohonan_id: d.permohonan_id, jenis: { in: JENIS_DIBACA } }] : [])],
});
export const JENIS_DIBACA = ["nota_pengantar", "shpib", "pksi"];
const MAKS_TEKS_CARI = 120_000;

/** Menyusun ulang bahan pencarian dan ciri kajian. Dipanggil setiap kali isinya berubah. */
export async function hitungUlang(k: Koneksi, id: string, padanan?: Padanan[]) {
  const d = await k.kajian.findUnique({
    where: { id },
    include: {
      permohonan: { select: { nomor_pksi: true, pos_tetap: true, uraian: true, merek: true, uji_lab: { where: { dibatalkan_pada: null }, select: { nomor_shpib: true } } } },
      pos: { orderBy: { urutan: "asc" } }, tag: { where: { status: "disetujui" } }, catatan: { where: { dibatalkan_pada: null } },
    },
  });
  if (!d) return;
  const daftar = padanan ?? (await ambilPadanan(k)), b = d.permohonan;
  const teks = await k.dokumen.findMany({ where: { ...dokumenKajian(d), status_baca: "terbaca" }, select: { teks: true }, orderBy: { diunggah_pada: "asc" } });
  const pos = b?.pos_tetap ?? d.pos_tarif ?? d.pos.find((x) => x.dipilih)?.pos ?? null;
  const ciri = ciriDari({ pos, nama: d.nama_barang, lain: [d.bentuk, d.komposisi, d.fungsi, d.proses, d.data_teknis, b?.uraian], tag: d.tag }, daftar);
  const isi = [
    d.nama_barang, d.bentuk, d.komposisi, d.fungsi, d.proses, d.kemasan, d.kumhs, d.catatan_pos, d.data_teknis, d.titik_kritis, d.mudah_keliru, b?.uraian, b?.merek,
    d.nomor_pksi, b?.nomor_pksi, d.nomor_shpib, ...(b?.uji_lab.map((x) => x.nomor_shpib) ?? []), ...d.pos.flatMap((x) => [x.pos, x.uraian, x.alasan]), ...d.tag.map((t) => t.nilai), ...d.catatan.flatMap((c) => [c.judul, c.isi]),
  ].filter(Boolean).join("\n");
  const naskah = teks.map((t) => t.teks).join("\n").slice(0, MAKS_TEKS_CARI);
  // Padanannya ikut disimpan, supaya "skim milk" menemukan kajian yang hanya menulis "susu skim".
  const padan = istilahDalam(`${isi}\n${naskah}`, daftar).flatMap(({ p }) => [p.istilah, ...p.padanan]);
  const semuaPos = [pos, ...d.pos.map((x) => x.pos)].filter((x): x is string => Boolean(x)).flatMap((x) => [x, rapiPos(x)]);
  // Diratakan dengan cara yang sama seperti kata yang dicari, sehingga nomor surat bergaris miring pun cocok.
  // Lewat SQL, supaya waktu ubah kajian hanya berubah oleh tangan analis.
  await k.$executeRaw`UPDATE kajian SET teks_cari = ${ratakan([isi, padan.join(" "), semuaPos.join(" "), naskah].join("\n"))}, ciri = ${JSON.stringify(ciri)}::jsonb WHERE id = ${id}::uuid`;
}

/** Nomor dan pos kajian yang tertaut dibaca dari permohonannya, jadi ikut disusun ulang saat permohonan berubah. */
export async function segarkanKajian(k: Koneksi, permohonan_id: string) {
  const d = await k.kajian.findUnique({ where: { permohonan_id }, select: { id: true } });
  if (d) await hitungUlang(k, d.id);
}
