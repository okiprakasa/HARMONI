import { createHash, randomUUID } from "node:crypto";
import { catatAudit } from "@/lib/audit";
import { db, type Koneksi, type Prisma } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { ambilPengaturan } from "@/lib/pengaturan";
import { penyimpanan } from "@/lib/penyimpanan";
import type { PenggunaSesi } from "@/lib/sesi";
import { JENIS_ARSIP, JENIS_DOKUMEN, KEPUTUSAN, KLASBAR } from "@/lib/status";
import { hariIni } from "@/lib/waktu";
import type { dokumen } from "@/lib/generated/prisma/client";
import { JENIS_DIBACA } from "./ciri";
import { milikPerusahaan, permintaanAktif } from "./importir";
import { kabariSemua, pemegang, semuaPeran } from "./penerima";
import { pegangBerkas, transaksi } from "./permohonan";

const TIPE: Record<string, { mime: string; cocok: (b: Buffer) => boolean }> = {
  pdf: { mime: "application/pdf", cocok: (b) => b.subarray(0, 1024).includes("%PDF-") },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", cocok: zip("word/") },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", cocok: zip("xl/") },
  jpg: { mime: "image/jpeg", cocok: (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) },
  png: { mime: "image/png", cocok: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
};
function zip(isi: string) {
  return (b: Buffer) => b.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 3, 4])) && b.includes(isi);
}

/** Ukuran, jenis, dan sidik berkas. Jenisnya dilihat dari isinya, bukan hanya dari namanya. */
export async function periksaBerkas(berkas: File): Promise<{ isi: Buffer; mime: string; hash: string }> {
  const { maks_mb } = await ambilPengaturan("berkas");
  if (!berkas.size) throw new Galat("Berkas kosong. Pilih berkas lain.", 422);
  if (berkas.size > maks_mb * 1_048_576) throw new Galat(`Berkas lebih besar dari ${maks_mb} MB. Perkecil ukurannya lalu unggah lagi.`, 413);
  const akhiran = berkas.name.split(".").at(-1)?.toLowerCase().replace("jpeg", "jpg") ?? "", isi = Buffer.from(await berkas.arrayBuffer()), tipe = TIPE[akhiran];
  if (!tipe?.cocok(isi)) throw new Galat("Jenis berkas tidak diterima. Gunakan PDF, DOCX, XLSX, JPG, atau PNG.", 415);
  return { isi, mime: tipe.mime, hash: createHash("sha256").update(isi).digest("hex") };
}

const DOKUMEN_TU = ["permohonan", "lampiran"];

export async function unggah(p: PenggunaSesi, permohonan_id: string, jenis: string, berkas: File) {
  const importir = p.peran === "importir";
  if (importir) jenis = "data_tambahan";
  if (!JENIS_DOKUMEN[jenis]) throw new Galat("Jenis dokumen belum dipilih.", 422, "jenis");
  const b = await db.permohonan.findUnique({ where: { id: permohonan_id } });
  if (!b || b.dibatalkan_pada) throw new Galat("Permohonan tidak ditemukan atau sudah dibatalkan.", 404);
  if (importir) await pastikanDiminta(db, p, permohonan_id);
  const boleh = importir || (p.peran === "tu" ? DOKUMEN_TU.includes(jenis) : pegangBerkas(p, b));
  if (!boleh) throw new Galat("Anda tidak berhak menambah dokumen jenis ini pada berkas ini.", 403);
  const { maks_importir_mb = 200 } = await ambilPengaturan("berkas");
  const { isi, mime, hash } = await periksaBerkas(berkas);
  if (await db.dokumen.findFirst({ where: { permohonan_id, hash, dibatalkan_pada: null, ...(importir && { pemilik_id: p.id }) } })) throw new Galat("Berkas yang sama sudah diunggah pada permohonan ini.", 409);
  const pastikanMuat = async (k: Koneksi) => {
    // Unggahan yang ditarik tetap tersimpan, jadi ikut dihitung.
    const { _sum } = await k.dokumen.aggregate({ where: { permohonan_id, jenis: "data_tambahan" }, _sum: { ukuran: true } });
    if ((_sum.ukuran ?? 0) + isi.length > maks_importir_mb * 1_048_576) throw new Galat(`Unggahan untuk permohonan ini sudah mencapai ${maks_importir_mb} MB. Hubungi petugas PTSP untuk menyampaikan sisanya.`, 413);
  };
  if (importir) await pastikanMuat(db);
  const kunci_simpan = randomUUID();
  await penyimpanan.simpan(kunci_simpan, isi);
  return transaksi(async (k) => {
    if (importir) {
      // Diperiksa lagi sambil mengunci berkas, karena permintaan datanya bisa saja baru ditutup.
      await k.$queryRaw`SELECT id FROM permohonan WHERE id = ${permohonan_id}::uuid FOR UPDATE`;
      await pastikanDiminta(k, p, permohonan_id);
      await pastikanMuat(k);
    }
    // Berkas yang menyusul ikut dibaca bila lembar kajiannya sudah ada.
    const baca = JENIS_DIBACA.includes(jenis) && (await k.kajian.count({ where: { permohonan_id } })) > 0;
    const d = await k.dokumen.create({
      data: { permohonan_id, jenis, nama_berkas: berkas.name.slice(-200), tipe: mime, ukuran: isi.length, hash, kunci_simpan, pemilik_id: p.id, dibuka_pada: KEPUTUSAN[jenis] === b.status ? new Date() : null, dicatat_di_nadine: !importir, status_baca: baca ? "menunggu" : "tidak_perlu" },
    });
    if (importir) await kabariSemua(k, [...(await pemegang(k, b)), ...(await semuaPeran(k, "tu"))], { judul: "Data tambahan", isi: `Pemohon mengunggah data tambahan pada permohonan ${b.id_nadine}. Buka HARMONI untuk melihatnya.`, permohonan_id, kunci_unik: `unggahan:${permohonan_id}:${hariIni()}` });
    await catatAudit(k, p, "Mengunggah dokumen", "dokumen", d.id, null, { permohonan_id, jenis, ukuran: d.ukuran });
    return d;
  }).catch(async (e: unknown) => {
    await penyimpanan.hapus(kunci_simpan).catch(() => {});
    throw e;
  });
}

async function pastikanDiminta(k: Koneksi, p: PenggunaSesi, id: string) {
  const b = await k.permohonan.findFirst({ where: { id, ...milikPerusahaan(p) }, include: { permintaan_data: { where: { dibatalkan_pada: null } } } });
  if (!b) throw new Galat("Permohonan tidak ditemukan.", 404);
  if (!permintaanAktif(b)) throw new Galat("Tidak ada permintaan data yang sedang menunggu, sehingga berkas tidak bisa diunggah.", 409);
}

const RESMI = Object.entries(KEPUTUSAN).map(([jenis, status]) => ({ jenis, dibuka_pada: { not: null }, permohonan: { status } }));
/** Dokumen yang boleh dibuka orang ini. Importir hanya mendapat unggahannya sendiri dan keputusan yang sudah terbit. */
export async function dokumenTerlihat(p: PenggunaSesi): Promise<Prisma.dokumenWhereInput | null> {
  if (p.peran === "importir") {
    const { importir } = await ambilPengaturan("kolom_tampil");
    return {
      dibatalkan_pada: null, permohonan: milikPerusahaan(p),
      OR: [{ pemilik_id: p.id }, ...(importir.dokumen ? RESMI : [])],
    };
  }
  const jenis = await jenisDokumenTerlihat(p);
  if (!jenis.length) return null;
  // Berkas arsip, permohonan yang dibatalkan, dan konsep keputusan yang belum terbit tidak pernah terbuka untuk PTSP.
  return { dibatalkan_pada: null, jenis: { in: jenis }, ...(p.peran === "ptsp" && { permohonan: { dibatalkan_pada: null }, OR: [{ jenis: { notIn: Object.keys(KEPUTUSAN) } }, ...RESMI] }) };
}

/** Konsep yang ternyata sudah final, atau PKSI yang diunggah sebelum statusnya dicatat, dibuka untuk pihak luar dengan sengaja. */
export async function bukaKeputusan(k: Koneksi, id: string, p: PenggunaSesi) {
  const d = await k.dokumen.findFirst({ where: { id, dibatalkan_pada: null, dibuka_pada: null, permohonan: { dibatalkan_pada: null } }, include: { permohonan: true } });
  if (!d?.permohonan) throw new Galat("Dokumen tidak ditemukan atau sudah terbuka untuk pemohon.", 404);
  if (!pegangBerkas(p, d.permohonan)) throw new Galat("Berkas ini tidak berada pada Anda atau seksi Anda, sehingga tidak bisa diubah.", 403);
  if (KEPUTUSAN[d.jenis] !== d.permohonan.status) throw new Galat("Dokumen ini baru bisa dibuka setelah keputusannya dicatat pada status permohonan.", 409);
  await k.dokumen.update({ where: { id }, data: { dibuka_pada: new Date() } });
  await catatAudit(k, p, "Membuka berkas keputusan untuk pemohon", "dokumen", id, null, { permohonan_id: d.permohonan_id, jenis: d.jenis });
}

/** Berkas yang belum lolos pindai hanya bisa dibuka pengunggahnya. Yang terinfeksi tidak bisa dibuka siapa pun. */
export function alasanTertutup(d: Pick<dokumen, "status_pindai" | "pemilik_id">, p: { id: string }): string | null {
  if (d.status_pindai === "terinfeksi") return "Berkas ini mengandung virus, sehingga tidak bisa dibuka.";
  if (d.status_pindai === "menunggu" && d.pemilik_id !== p.id) return "Berkas ini masih dipindai antivirus. Coba lagi beberapa menit lagi.";
  return null;
}

const INTERNAL = ["shpib", "nota_pengantar"];
async function jenisDokumenTerlihat(p: PenggunaSesi): Promise<string[]> {
  if (KLASBAR.includes(p.peran)) return Object.keys({ ...JENIS_DOKUMEN, ...JENIS_ARSIP });
  if (p.peran !== "ptsp") return [];
  const { ptsp } = await ambilPengaturan("kolom_tampil");
  return Object.keys(JENIS_DOKUMEN).filter((j) => (INTERNAL.includes(j) ? ptsp.catatan : ptsp.dokumen));
}
