import { batasAmbilContoh, batasData, hitungHariKerja, hitungJam, tambahHariKerja, type AturanJam, type HasilJam, type HariLibur } from "@/lib/hari-kerja";
import { catatAudit, type Pelaku } from "@/lib/audit";
import { db, type Koneksi, type Prisma } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { enkripsi, hashKode, kodeVerifikasi } from "@/lib/kripto";
import { kabariImportir, kabariPegawai, kabariPemohon, kirimKodeVerifikasi } from "@/lib/notifikasi";
import { ambilLibur, barisBerlaku } from "@/lib/pengaturan";
import { KEPUTUSAN, kembali, milikTu, namaLangkah, perluIsian, STATUS, statusLanjutan, sudahSelesai, type Status } from "@/lib/status";
import { hariIni, isi, isiAtauNull, keDate, tglPanjang } from "@/lib/waktu";
import type { PenggunaSesi } from "@/lib/sesi";
import { segarkanArsip, segarkanKajian } from "./ciri";
import { kabariSemua, kasiUntuk } from "./penerima";
import { perusahaanDari } from "./perusahaan";
import { periksaTayang } from "./ringkasan";
import { posTarif, rapiNomor, type IsianDisposisi, type IsianPermohonan, type IsianStatus } from "./skema";

export type Opsi = { kabari?: boolean };

export const hashVerifikasi = (id_nadine: string, kode: string) => hashKode("lacak", `${id_nadine}:${kode}`);

async function kunciBerkas(k: Koneksi, id: string) {
  await k.$queryRaw`SELECT id FROM permohonan WHERE id = ${id}::uuid FOR UPDATE`;
  const b = await k.permohonan.findUnique({ where: { id }, include: { importir: true, uji_lab: { where: { dibatalkan_pada: null } } } });
  if (!b) throw new Galat("Permohonan tidak ditemukan.", 404);
  if (b.dibatalkan_pada) throw new Galat("Permohonan ini sudah dibatalkan, sehingga tidak bisa diubah.", 409);
  return b;
}

const tidakDepan = (t: string, nama: string, kolom = "tanggal") => {
  if (t > hariIni()) throw new Galat(`${nama} tidak boleh setelah hari ini.`, 422, kolom);
};

// ---------- Hak atas berkas ----------

type BerkasHak = { status: Status; pelaksana_id: string | null; seksi: string | null };

export function pegangBerkas(p: PenggunaSesi, b: BerkasHak): boolean {
  if (p.peran === "pelaksana") return b.pelaksana_id === p.id;
  if (p.peran === "kasi") return !b.seksi || b.seksi === p.seksi;
  return false;
}
export const bolehPindah = (p: PenggunaSesi, b: BerkasHak, ke: Status) =>
  milikTu(ke) ? p.peran === "tu" : pegangBerkas(p, b);
export const bolehUrungkan = (p: PenggunaSesi, b: BerkasHak) =>
  b.status !== "terdaftar" && (milikTu(b.status) ? p.peran === "tu" : pegangBerkas(p, b));

function tolakBukanPemegang(p: PenggunaSesi, b: BerkasHak) {
  if (!pegangBerkas(p, b)) throw new Galat("Berkas ini tidak berada pada Anda atau seksi Anda, sehingga tidak bisa diubah.", 403);
}

/** Satu nomor PKSI untuk satu permohonan. Nomor ganda hampir selalu salah ketik. */
async function pastikanNomorPksi(k: Koneksi, nomor: string, kecuali: string) {
  await k.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"pksi:" + nomor}))`;
  const ada = await k.permohonan.findFirst({ where: { nomor_pksi: nomor, dibatalkan_pada: null, NOT: { id: kecuali } }, select: { id_nadine: true } });
  if (ada) throw new Galat(`Nomor PKSI ${nomor} sudah dipakai pada permohonan ${ada.id_nadine}. Periksa kembali nomornya.`, 409, "nomor");
}

// ---------- Pendaftaran ----------

async function dataPokok(k: Koneksi, d: IsianPermohonan) {
  tidakDepan(d.tanggal_diterima, "Tanggal diterima", "tanggal_diterima");
  if (d.tanggal_lengkap) tidakDepan(d.tanggal_lengkap, "Tanggal lengkap", "tanggal_lengkap");
  let asal_id: string | null = null;
  if (d.jenis === "peninjauan") {
    // PKSI lama sering belum ada di HARMONI. Nomornya tetap disimpan, dan tertaut sendiri begitu PKSI itu tercatat.
    asal_id = (await k.permohonan.findFirst({ where: { nomor_pksi: d.nomor_pksi_asal, dibatalkan_pada: null, status: "terbit" } }))?.id ?? null;
  }
  return {
    id_nadine: d.id_nadine, jenis: d.jenis, asal_id, nomor_pksi_asal: d.jenis === "peninjauan" ? d.nomor_pksi_asal : null, nomor_surat: d.nomor_surat, tanggal_surat: d.tanggal_surat ? keDate(d.tanggal_surat) : null,
    nama_barang: d.nama_barang, merek: d.merek, data_pendukung: d.data_pendukung, uraian: d.uraian, ada_contoh: d.ada_contoh,
    contoh_diminta: d.ada_contoh && d.contoh_diminta, pelabuhan: d.pelabuhan, pos_pendapat: d.pos_pendapat, sedang_pib: d.sedang_pib,
    sedang_keberatan: d.sedang_keberatan, tanggal_diterima: keDate(d.tanggal_diterima),
    tanggal_lengkap: keDate(d.tanggal_lengkap ?? d.tanggal_diterima), seksi: d.seksi,
  };
}

const dataImportir = (d: IsianPermohonan) => ({
  nama: d.perusahaan, alamat: d.alamat, telepon: d.telepon, email: d.email, nomor_identitas: d.nomor_identitas,
});

async function pastikanIdKosong(k: Koneksi, id_nadine: string, kecuali?: string) {
  await k.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"nadine:" + id_nadine}))`;
  const ada = await k.permohonan.findFirst({ where: { id_nadine, dibatalkan_pada: null, NOT: kecuali ? { id: kecuali } : undefined } });
  if (ada) throw new Galat(`ID Nadine ${id_nadine} sudah terdaftar.`, 409, "id_nadine");
}

export async function daftarkan(k: Koneksi, d: IsianPermohonan, pelaku: Pelaku, opsi: Opsi = { kabari: true }) {
  await pastikanIdKosong(k, d.id_nadine);
  const pokok = await dataPokok(k, d);
  const aturan = await barisBerlaku("aturan_jam", d.tanggal_diterima, k);
  const kode = kodeVerifikasi();
  const importir = await k.importir.create({ data: { ...dataImportir(d), npwp: d.npwp ? enkripsi(d.npwp) : null, perusahaan_id: await perusahaanDari(k, d.nomor_identitas) } });
  const b = await k.permohonan.create({
    data: {
      ...pokok, kode_verifikasi: hashVerifikasi(d.id_nadine, kode), importir_id: importir.id,
      versi_aturan_jam: aturan.id, aturan_jam: aturan.nilai as Prisma.InputJsonValue,
      riwayat: { create: { status: "terdaftar", tahap_luar: "diterima", tanggal_kejadian: keDate(d.tanggal_diterima), pelaku_id: pelaku.id } },
    },
  });
  await catatAudit(k, pelaku, "Mendaftarkan permohonan", "permohonan", b.id, null, { id_nadine: b.id_nadine, jenis: b.jenis, tanggal_diterima: d.tanggal_diterima, perusahaan: d.perusahaan, nomor_identitas: d.nomor_identitas });
  if (opsi.kabari && d.email) await kirimKodeVerifikasi(k, b, d.email, kode);
  if (opsi.kabari && !d.disposisi?.pelaksana_id) await kabariSemua(k, await kasiUntuk(k, d.seksi), { judul: "Berkas baru", isi: `Permohonan ${b.id_nadine} terdaftar dan belum dibagikan. Buka HARMONI untuk melihatnya.`, permohonan_id: b.id }, pelaku.id);
  return { id: b.id, id_nadine: b.id_nadine, kode, terkirim: Boolean(opsi.kabari && d.email), asalBelumAda: d.jenis === "peninjauan" && !b.asal_id };
}

export async function perbaiki(k: Koneksi, id: string, d: IsianPermohonan, pelaku: Pelaku) {
  const b = await kunciBerkas(k, id);
  // Formulir yang dibuka sebelum Kasi memindahkan berkas tidak boleh mengembalikannya ke seksi lama.
  if (d.seksi_semula !== undefined && d.seksi_semula !== (b.seksi ?? "")) throw new Galat("Seksi berkas ini baru saja diubah orang lain. Muat ulang halaman, lalu simpan lagi.", 409);
  // Kode terikat pada ID Nadine. Email yang diganti juga butuh kode baru, karena kode lama mungkin sudah sampai ke orang lain.
  const idBerubah = d.id_nadine !== b.id_nadine, emailBerubah = d.email !== b.importir.email;
  if (idBerubah) await pastikanIdKosong(k, d.id_nadine, id);
  if (b.pelaksana_id && d.seksi && d.seksi !== b.seksi) throw new Galat("Berkas ini sudah dibagikan, jadi hanya Kasi yang bisa memindahkannya ke seksi lain. Muat ulang halaman, lalu simpan lagi.", 409);
  // Seksi berkas yang sudah dibagikan hanya berubah lewat Kasi, bukan dari formulir yang mungkin dibuka lebih dulu.
  const pokok = { ...(await dataPokok(k, d)), ...(b.pelaksana_id && { seksi: b.seksi }) };
  const berikut = await k.riwayat_status.findFirst({
    where: { permohonan_id: id, dibatalkan_pada: null, status: { not: "terdaftar" } }, orderBy: { tanggal_kejadian: "asc" },
  });
  if (berikut && pokok.tanggal_diterima > berikut.tanggal_kejadian)
    throw new Galat(`Tanggal diterima tidak boleh setelah kejadian berikutnya, ${tglPanjang(isi(berikut.tanggal_kejadian))}.`, 422, "tanggal_diterima");
  const selesai = b.tanggal_pksi ?? b.tanggal_tolak;
  if (selesai && pokok.tanggal_lengkap > selesai) throw new Galat(`Tanggal lengkap tidak boleh setelah permohonan selesai, ${tglPanjang(isi(selesai))}.`, 422, "tanggal_lengkap");
  // Acuan jam mengikuti tanggal diterima, jadi ikut dibaca ulang bila tanggalnya dibetulkan.
  const aturan = isi(pokok.tanggal_diterima) !== isi(b.tanggal_diterima) ? await barisBerlaku("aturan_jam", d.tanggal_diterima, k) : null;
  const jam = aturan && aturan.id !== b.versi_aturan_jam ? { versi_aturan_jam: aturan.id, aturan_jam: aturan.nilai as Prisma.InputJsonValue } : null;
  if (jam) {
    const libur = await ambilLibur(k);
    for (const x of await k.permintaan_data.findMany({ where: { permohonan_id: id, dibatalkan_pada: null, tanggal_lengkap: null } }))
      await k.permintaan_data.update({ where: { id: x.id }, data: { batas: keDate(batasData(isi(x.tanggal), jam.aturan_jam as unknown as AturanJam, libur)) } });
  }
  const kode = idBerubah || emailBerubah ? kodeVerifikasi() : null;
  if (emailBerubah) await k.notifikasi.updateMany({ where: { permohonan_id: id, kanal: "email", status: "antre" }, data: { status: "batal", isi: null } });
  await k.permohonan.update({ where: { id }, data: { ...pokok, ...jam, ...(kode ? { kode_verifikasi: hashVerifikasi(d.id_nadine, kode) } : {}) } });
  // Tautan ke akun importir ikut berubah, supaya perusahaan lain tidak melihat berkas yang salah catat.
  const perusahaan_id = d.nomor_identitas ? await perusahaanDari(k, d.nomor_identitas) : d.perusahaan === b.importir.nama && !b.importir.nomor_identitas ? b.importir.perusahaan_id : null;
  await k.importir.update({ where: { id: b.importir_id }, data: { ...dataImportir(d), perusahaan_id, ...(d.npwp ? { npwp: enkripsi(d.npwp) } : {}) } });
  await k.riwayat_status.updateMany({ where: { permohonan_id: id, status: "terdaftar" }, data: { tanggal_kejadian: pokok.tanggal_diterima } });
  // Siapa yang bisa melihat berkas ini ikut berubah bila perusahaan, identitas, atau emailnya diganti, jadi ikut dicatat.
  const akun = async (i: string | null) => (i ? (await k.perusahaan.findUnique({ where: { id: i }, select: { nama: true } }))?.nama ?? null : null);
  const pemohon = { perusahaan: b.importir.nama, nomor_identitas: b.importir.nomor_identitas, akun_importir: await akun(b.importir.perusahaan_id) };
  const ringkas = (x: typeof pokok) => ({
    id_nadine: x.id_nadine, nama_barang: x.nama_barang, tanggal_diterima: isi(x.tanggal_diterima), tanggal_lengkap: isi(x.tanggal_lengkap), seksi: x.seksi,
  });
  await segarkanKajian(k, id);
  await segarkanArsip(k, b.nomor_pksi_asal, pokok.nomor_pksi_asal);
  const lembar = await k.kajian.findUnique({ where: { permohonan_id: id }, select: { id: true } });
  if (lembar) await periksaTayang(k, lembar.id);
  await catatAudit(k, pelaku, "Memperbaiki data permohonan", "permohonan", id, { ...ringkas(b), ...pemohon }, { ...ringkas(pokok), perusahaan: d.perusahaan, nomor_identitas: d.nomor_identitas, akun_importir: await akun(perusahaan_id), ...(emailBerubah && { email_pemohon: "diganti" }) });
  if (kode && d.email) await kirimKodeVerifikasi(k, { id, id_nadine: d.id_nadine }, d.email, kode);
  return { id, kode, terkirim: Boolean(kode && d.email) };
}

export async function gantiKode(k: Koneksi, id: string, pelaku: Pelaku) {
  const b = await kunciBerkas(k, id);
  const kode = kodeVerifikasi();
  await k.permohonan.update({ where: { id }, data: { kode_verifikasi: hashVerifikasi(b.id_nadine, kode) } });
  await catatAudit(k, pelaku, "Membuat kode verifikasi baru", "permohonan", id);
  if (b.importir.email) await kirimKodeVerifikasi(k, b, b.importir.email, kode);
  return { id_nadine: b.id_nadine, kode, terkirim: Boolean(b.importir.email) };
}

export async function batalkan(k: Koneksi, id: string, alasan: string, pelaku: Pelaku) {
  const b = await kunciBerkas(k, id);
  await k.permohonan.update({ where: { id }, data: { dibatalkan_pada: new Date(), alasan_batal: alasan } });
  await k.notifikasi.updateMany({ where: { permohonan_id: id, status: "antre" }, data: { status: "batal", isi: null } });
  await segarkanKajian(k, id);
  await segarkanArsip(k, b.nomor_pksi_asal);
  await catatAudit(k, pelaku, "Membatalkan pendaftaran", "permohonan", id, { id_nadine: b.id_nadine, status: b.status }, { alasan });
}

// ---------- Status ----------

export async function pindahStatus(k: Koneksi, id: string, d: IsianStatus, pelaku: Pelaku, p: PenggunaSesi | null, opsi: Opsi = { kabari: true }) {
  const b = await kunciBerkas(k, id);
  if (p && !bolehPindah(p, b, d.ke)) {
    throw new Galat(milikTu(d.ke) ? "Hanya TU yang bisa mencatat status ini." : "Berkas ini tidak berada pada Anda atau seksi Anda, sehingga statusnya tidak bisa diubah.", 403);
  }
  if (b.status !== d.dari) throw new Galat(`Status sudah berubah menjadi "${STATUS[b.status].nama}". Muat ulang halaman untuk melihatnya.`, 409);
  const labTerbuka = b.uji_lab.find((u) => !u.tanggal_shpib);
  if (!statusLanjutan(b.status, Boolean(labTerbuka)).includes(d.ke))
    throw new Galat(`Dari "${STATUS[b.status].nama}" tidak bisa langsung ke "${STATUS[d.ke].nama}".`, 422);
  if (d.ke === "terbit" && labTerbuka) throw new Galat("Hasil uji lab belum dicatat. Kembalikan ke penyusunan kajian, lalu catat hasil labnya.", 422);
  const dataTerbuka = await k.permintaan_data.count({ where: { permohonan_id: id, dibatalkan_pada: null, tanggal_lengkap: null } });
  if (d.ke === "terbit" && dataTerbuka) throw new Galat("Permintaan data belum ditutup. Kembalikan ke penyusunan kajian lebih dulu.", 422);
  if (kembali(d.ke, b.status) && !d.catatan) throw new Galat("Tulis yang perlu diperbaiki, supaya pelaksana bisa langsung mengerjakannya.", 422, "catatan");
  if (d.ke === "diterima_pelaksana" && !b.pelaksana_id) throw new Galat("Pelaksana belum ditentukan. Bagikan berkas ini lebih dulu.", 422);

  tidakDepan(d.tanggal, "Tanggal");
  const terakhir = await k.riwayat_status.findFirst({ where: { permohonan_id: id, dibatalkan_pada: null }, orderBy: { tanggal_kejadian: "desc" } });
  if (d.ke === "hasil_lab") {
    // SHPIB bisa bertanggal lebih awal daripada kejadian lain yang dicatat selama uji berjalan.
    if (d.tanggal < isi(labTerbuka!.tanggal_nd)) throw new Galat(`Tanggal SHPIB tidak boleh sebelum tanggal ND uji lab, ${tglPanjang(isi(labTerbuka!.tanggal_nd))}.`, 422, "tanggal");
  } else if (terakhir && d.tanggal < isi(terakhir.tanggal_kejadian)) {
    throw new Galat(`Tanggal tidak boleh sebelum kejadian terakhir, ${tglPanjang(isi(terakhir.tanggal_kejadian))}.`, 422, "tanggal");
  }

  const wajibIsi = (nilai: string | null, nama: string, kolom: string) => {
    if (!nilai) throw new Galat(`${nama} belum diisi.`, 422, kolom);
    return nilai;
  };
  const tgl = keDate(d.tanggal);
  const tahap = STATUS[d.ke].tahap;
  const r = await k.riwayat_status.create({
    data: { permohonan_id: id, status: d.ke, tahap_luar: tahap, tanggal_kejadian: tgl, pelaku_id: pelaku.id, catatan: d.catatan },
  });
  const ubah: Prisma.permohonanUncheckedUpdateInput = { status: d.ke };

  // Penelitian yang dilanjutkan menutup permintaan data, sehingga hitungan 30 hari kerja berjalan lagi.
  if ((d.dari === "permintaan_data" && d.ke === "pemeriksaan_awal") || (d.ke === "penyusunan_kajian" && dataTerbuka)) {
    await k.permintaan_data.updateMany({
      where: { permohonan_id: id, dibatalkan_pada: null, tanggal_lengkap: null }, data: { tanggal_lengkap: tgl, riwayat_selesai_id: r.id },
    });
  }
  switch (d.ke) {
    case "permintaan_data": {
      const batas = batasData(d.tanggal, b.aturan_jam as unknown as AturanJam, await ambilLibur(k));
      await k.permintaan_data.create({
        data: { permohonan_id: id, riwayat_id: r.id, nomor: wajibIsi(d.nomor, "Nomor surat permintaan data", "nomor"), tanggal: tgl, batas: keDate(batas) },
      });
      break;
    }
    case "uji_lab":
      if (labTerbuka) throw new Galat("Uji lab sebelumnya belum selesai. Catat hasilnya lebih dulu.", 422);
      await k.uji_lab.create({
        data: { permohonan_id: id, riwayat_id: r.id, nomor_nd: wajibIsi(d.nomor, "Nomor ND uji lab", "nomor"), tanggal_nd: tgl, nomor_ceisa: d.nomor_ceisa },
      });
      break;
    case "hasil_lab":
      await k.uji_lab.update({
        where: { id: labTerbuka!.id }, data: { nomor_shpib: wajibIsi(d.nomor, "Nomor SHPIB", "nomor"), tanggal_shpib: tgl, riwayat_selesai_id: r.id },
      });
      break;
    case "terbit": {
      const pos = posTarif.safeParse(d.pos_tetap ?? undefined);
      if (!pos.success) throw new Galat(pos.error.issues[0]!.message, 422, "pos_tetap");
      const nomor = rapiNomor(wajibIsi(d.nomor, "Nomor PKSI", "nomor"));
      await pastikanNomorPksi(k, nomor, id);
      Object.assign(ubah, { nomor_pksi: nomor, tanggal_pksi: tgl, pos_tetap: pos.data });
      break;
    }
    case "ditolak":
      Object.assign(ubah, { nomor_tolak: wajibIsi(d.nomor, "Nomor surat penolakan", "nomor"), tanggal_tolak: tgl, alasan_tolak: wajibIsi(d.alasan, "Alasan penolakan", "alasan") });
      break;
  }
  await k.permohonan.update({ where: { id }, data: ubah });
  if (d.ke === "terbit") await k.permohonan.updateMany({ where: { nomor_pksi_asal: rapiNomor(d.nomor!), asal_id: null, dibatalkan_pada: null, NOT: { id } }, data: { asal_id: id } });
  if (["hasil_lab", "terbit"].includes(d.ke)) await segarkanKajian(k, id);
  if (d.ke === "terbit") await segarkanArsip(k, b.nomor_pksi_asal);
  await catatAudit(k, pelaku, "Mengubah status", "permohonan", id, { status: b.status }, { status: d.ke, tanggal: d.tanggal });

  if (opsi.kabari) {
    if (STATUS[b.status].tahap !== tahap) {
      if (b.importir.email) await kabariPemohon(k, b, b.importir.email, r.id, tahap);
      if (b.importir.perusahaan_id) await kabariImportir(k, b, b.importir.perusahaan_id, r.id, tahap);
    }
    if (b.pelaksana_id && b.pelaksana_id !== pelaku.id) {
      await kabariPegawai(k, b.pelaksana_id, {
        judul: "Status berubah", isi: `Ada perubahan status pada permohonan ${b.id_nadine}. Buka HARMONI untuk melihatnya.`, permohonan_id: id, riwayat_id: r.id, telegram: true,
      });
    }
    if (d.ke === "reviu") await kabariSemua(k, await kasiUntuk(k, b.seksi), { judul: "Berkas perlu direviu", isi: `Permohonan ${b.id_nadine} menunggu reviu. Buka HARMONI untuk melihatnya.`, permohonan_id: id, riwayat_id: r.id }, pelaku.id);
  }
  return { status: d.ke, nama: STATUS[d.ke].nama };
}

/** Mencatat disposisi yang sudah terjadi di Nadine, sampai ke pelaksananya bila disebut. Kasi dan pelaksana tidak perlu mencatatnya lagi. */
export async function catatDisposisi(k: Koneksi, id: string, d: IsianDisposisi, p: PenggunaSesi) {
  const b = await kunciBerkas(k, id);
  if (!milikTu(b.status)) throw new Galat(`Disposisi tidak bisa dicatat lagi, statusnya sudah "${STATUS[b.status].nama}".`, 409);
  const isian = (dari: Status, ke: Status, tanggal: string): IsianStatus => ({ dari, ke, tanggal, catatan: null, nomor: null, nomor_ceisa: null, pos_tetap: null, alasan: null });
  if (b.status === "terdaftar") await pindahStatus(k, id, isian("terdaftar", "dalam_disposisi", d.tanggal_disposisi), p, p);
  if (!d.pelaksana_id) return { status: "dalam_disposisi" as Status };
  const baru = await k.pengguna.findUnique({ where: { id: d.pelaksana_id } });
  if (!baru?.aktif || baru.peran !== "pelaksana") throw new Galat("Pelaksana tidak ditemukan atau sudah tidak aktif.", 422);
  if (!d.tanggal_pelaksana) throw new Galat("Tanggal sampai di pelaksana belum diisi.", 422);
  await k.permohonan.update({ where: { id }, data: { pelaksana_id: baru.id, seksi: baru.seksi } });
  await catatAudit(k, p, "Membagikan berkas", "permohonan", id, { pelaksana_id: b.pelaksana_id }, { pelaksana_id: baru.id, nama: baru.nama, sumber: "Disposisi Nadine" });
  // Haknya sudah diperiksa di atas. Yang dicatat adalah pembagian yang sudah dilakukan Kasi di Nadine.
  await pindahStatus(k, id, isian("dalam_disposisi", "diterima_pelaksana", d.tanggal_pelaksana), p, null);
  return { status: "diterima_pelaksana" as Status };
}

/** Membatalkan status terakhir. Barisnya tetap tersimpan dan tercatat siapa yang membatalkan. */
export async function urungkan(k: Koneksi, id: string, dari: Status, p: PenggunaSesi) {
  const b = await kunciBerkas(k, id);
  if (!bolehUrungkan(p, b)) throw new Galat("Status ini tidak bisa Anda urungkan.", 403);
  if (b.status !== dari) throw new Galat(`Status sudah berubah menjadi "${STATUS[b.status].nama}". Muat ulang halaman untuk melihatnya.`, 409);
  const [akhir, sebelum] = await k.riwayat_status.findMany({ where: { permohonan_id: id, dibatalkan_pada: null }, orderBy: { urutan: "desc" }, take: 2 });
  if (!akhir || !sebelum) throw new Galat("Tidak ada status yang bisa diurungkan.", 409);
  if (akhir.status === "terbit" && (await k.permohonan.count({ where: { asal_id: id, dibatalkan_pada: null } })))
    throw new Galat("PKSI ini sudah menjadi asal permohonan peninjauan, sehingga status terbitnya tidak bisa diurungkan.", 409);
  const kini = new Date();
  await k.riwayat_status.update({ where: { id: akhir.id }, data: { dibatalkan_pada: kini, dibatalkan_oleh: p.nama } });
  await k.permintaan_data.updateMany({ where: { riwayat_id: akhir.id }, data: { dibatalkan_pada: kini } });
  await k.permintaan_data.updateMany({ where: { riwayat_selesai_id: akhir.id }, data: { tanggal_lengkap: null, riwayat_selesai_id: null } });
  await k.uji_lab.updateMany({ where: { riwayat_id: akhir.id }, data: { dibatalkan_pada: kini } });
  await k.uji_lab.updateMany({ where: { riwayat_selesai_id: akhir.id }, data: { nomor_shpib: null, tanggal_shpib: null, riwayat_selesai_id: null } });
  // Keputusannya batal, jadi berkasnya kembali menjadi konsep sampai dibuka lagi dengan sengaja.
  await k.dokumen.updateMany({ where: { permohonan_id: id, jenis: { in: Object.keys(KEPUTUSAN) } }, data: { dibuka_pada: null } });
  await k.notifikasi.updateMany({ where: { riwayat_id: akhir.id, status: "antre" }, data: { status: "batal", isi: null } });
  await k.permohonan.update({
    where: { id },
    data: {
      status: sebelum.status,
      ...(akhir.status === "terbit" ? { nomor_pksi: null, tanggal_pksi: null, pos_tetap: null } : {}),
      ...(akhir.status === "ditolak" ? { nomor_tolak: null, tanggal_tolak: null, alasan_tolak: null } : {}),
    },
  });
  await segarkanKajian(k, id);
  await segarkanArsip(k, b.nomor_pksi_asal);
  await catatAudit(k, p, "Mengurungkan status", "permohonan", id, { status: akhir.status, tanggal: isi(akhir.tanggal_kejadian) }, { status: sebelum.status });
  return { status: sebelum.status, nama: STATUS[sebelum.status].nama };
}

export async function bagikan(k: Koneksi, id: string, pelaksana_id: string, p: PenggunaSesi) {
  const b = await kunciBerkas(k, id);
  tolakBukanPemegang(p, b);
  if (sudahSelesai(b.status)) throw new Galat("Permohonan sudah selesai, sehingga pelaksananya tidak bisa diganti.", 409);
  const baru = await k.pengguna.findUnique({ where: { id: pelaksana_id } });
  if (!baru?.aktif || baru.peran !== "pelaksana") throw new Galat("Pelaksana tidak ditemukan atau sudah tidak aktif.", 422);
  if (baru.seksi !== p.seksi) throw new Galat("Pelaksana ini bukan anggota seksi Anda.", 403);
  await k.permohonan.update({ where: { id }, data: { pelaksana_id, seksi: baru.seksi } });
  await catatAudit(k, p, "Membagikan berkas", "permohonan", id, { pelaksana_id: b.pelaksana_id }, { pelaksana_id, nama: baru.nama });
  await kabariPegawai(k, pelaksana_id, { judul: "Berkas baru", isi: `Permohonan ${b.id_nadine} dibagikan kepada Anda. Buka HARMONI untuk melihatnya.`, permohonan_id: id });
}

/** Berkas yang salah seksi diserahkan ke Kasi seksi lain, yang lalu membagikannya sendiri. */
export async function pindahSeksi(k: Koneksi, id: string, seksi: string, alasan: string, p: PenggunaSesi) {
  const b = await kunciBerkas(k, id);
  tolakBukanPemegang(p, b);
  if (sudahSelesai(b.status)) throw new Galat("Permohonan sudah selesai, sehingga seksinya tidak bisa diganti.", 409);
  if (seksi === b.seksi) throw new Galat("Berkas ini sudah berada di seksi itu.", 422, "seksi");
  if (!(await k.pengguna.count({ where: { peran: "kasi", aktif: true, seksi } }))) throw new Galat("Seksi itu belum punya Kasi yang aktif.", 422, "seksi");
  await k.permohonan.update({ where: { id }, data: { seksi, pelaksana_id: null } });
  await catatAudit(k, p, "Memindahkan berkas ke seksi lain", "permohonan", id, { seksi: b.seksi, pelaksana_id: b.pelaksana_id }, { seksi, alasan });
  const pesan = { judul: "Berkas dipindahkan", isi: `Permohonan ${b.id_nadine} dipindahkan ke seksi lain. Buka HARMONI untuk melihatnya.`, permohonan_id: id };
  await kabariSemua(k, await kasiUntuk(k, seksi), pesan, p.id);
  if (b.pelaksana_id) await kabariPegawai(k, b.pelaksana_id, pesan);
}

/** Memperbaiki nomor surat yang salah ketik tanpa mengurungkan status. Pemohon tidak dikabari. Tanggal dan pos hanya untuk PKSI yang sudah terbit. */
export async function perbaikiNomor(k: Koneksi, id: string, d: { riwayat_id: string; nomor: string; tanggal?: string | null; pos_tetap?: string | null }, p: PenggunaSesi) {
  const { riwayat_id } = d;
  let nomor = d.nomor;
  const b = await kunciBerkas(k, id);
  tolakBukanPemegang(p, b);
  const r = await k.riwayat_status.findFirst({ where: { id: riwayat_id, permohonan_id: id, dibatalkan_pada: null } });
  const minta = r && (await k.permintaan_data.findFirst({ where: { riwayat_id: r.id } }));
  const lab = r && b.uji_lab.find((u) => u.riwayat_id === r.id || u.riwayat_selesai_id === r.id);
  let lama: string | null = null, penetapan: { sebelum: object; sesudah: object } | null = null;
  if (minta) {
    lama = minta.nomor;
    await k.permintaan_data.update({ where: { id: minta.id }, data: { nomor } });
  } else if (lab) {
    const kolom = lab.riwayat_id === r.id ? "nomor_nd" : "nomor_shpib";
    lama = lab[kolom];
    await k.uji_lab.update({ where: { id: lab.id }, data: { [kolom]: nomor } });
  } else if (r?.status === "terbit") {
    nomor = rapiNomor(nomor);
    await pastikanNomorPksi(k, nomor, id);
    const pos = d.pos_tetap ? posTarif.safeParse(d.pos_tetap) : null, tanggal = d.tanggal ?? isi(b.tanggal_pksi!);
    if (pos && !pos.success) throw new Galat(pos.error.issues[0]!.message, 422, "pos_tetap");
    tidakDepan(tanggal, "Tanggal PKSI");
    const sebelum = await k.riwayat_status.findFirst({ where: { permohonan_id: id, dibatalkan_pada: null, NOT: { id: r.id } }, orderBy: { tanggal_kejadian: "desc" } });
    if (sebelum && tanggal < isi(sebelum.tanggal_kejadian)) throw new Galat(`Tanggal PKSI tidak boleh sebelum kejadian sebelumnya, ${tglPanjang(isi(sebelum.tanggal_kejadian))}.`, 422, "tanggal");
    lama = b.nomor_pksi;
    penetapan = { sebelum: { tanggal: isi(b.tanggal_pksi!), pos_tetap: b.pos_tetap }, sesudah: { tanggal, pos_tetap: pos?.data ?? b.pos_tetap } };
    await k.permohonan.update({ where: { id }, data: { nomor_pksi: nomor, tanggal_pksi: keDate(tanggal), pos_tetap: pos?.data ?? b.pos_tetap } });
    await k.riwayat_status.update({ where: { id: r.id }, data: { tanggal_kejadian: keDate(tanggal) } });
    if (lama !== nomor) {
      // Peninjauan yang tadinya tertaut karena nomor yang salah dilepas, lalu dicarikan PKSI yang memang bernomor itu.
      await k.permohonan.updateMany({ where: { asal_id: id, nomor_pksi_asal: lama }, data: { asal_id: null } });
      const benar = lama && (await k.permohonan.findFirst({ where: { nomor_pksi: lama, status: "terbit", dibatalkan_pada: null, NOT: { id } }, select: { id: true } }));
      if (benar) await k.permohonan.updateMany({ where: { nomor_pksi_asal: lama, asal_id: null, dibatalkan_pada: null, NOT: { id: benar.id } }, data: { asal_id: benar.id } });
    }
    await k.permohonan.updateMany({ where: { nomor_pksi_asal: nomor, asal_id: null, dibatalkan_pada: null, NOT: { id } }, data: { asal_id: id } });
  } else if (r?.status === "ditolak") {
    lama = b.nomor_tolak;
    await k.permohonan.update({ where: { id }, data: { nomor_tolak: nomor } });
  } else throw new Galat("Status ini tidak memiliki nomor surat.", 409);
  await segarkanKajian(k, id);
  await segarkanArsip(k, b.nomor_pksi_asal);
  await catatAudit(k, p, "Memperbaiki nomor surat", "permohonan", id, { status: r.status, nomor: lama, ...penetapan?.sebelum }, { nomor, ...penetapan?.sesudah });
}

/** Batas yang masih berjalan ikut bergeser saat daftar hari libur berubah. Panggil sebelum dan sesudah perubahannya. */
export async function geserBatas(k: Koneksi, lama: HariLibur) {
  const baru = await ambilLibur(k);
  let jumlah = 0;
  for (const d of await k.permintaan_data.findMany({ where: { tanggal_lengkap: null, dibatalkan_pada: null, permohonan: { dibatalkan_pada: null, tanggal_pksi: null, tanggal_tolak: null } }, include: { permohonan: { select: { aturan_jam: true } } } })) {
    const batas = batasData(isi(d.tanggal), d.permohonan.aturan_jam as unknown as AturanJam, baru);
    if (batas === isi(d.batas)) continue;
    await k.permintaan_data.update({ where: { id: d.id }, data: { batas: keDate(batas) } });
    jumlah++;
  }
  for (const t of await k.tiket.findMany({ where: { status: "menunggu", dijawab_pada: null, naik_pada: null }, select: { id: true, batas: true, dibuat_pada: true } })) {
    const dibuat = hariIni(t.dibuat_pada), batas = tambahHariKerja(dibuat, hitungHariKerja(dibuat, isi(t.batas), lama), baru);
    if (batas !== isi(t.batas)) await k.tiket.update({ where: { id: t.id }, data: { batas: keDate(batas) } });
  }
  return jumlah;
}

// ---------- Hitungan untuk satu berkas ----------

export const SERTA = {
  importir: true,
  pelaksana: { select: { id: true, nama: true } },
  permintaan_data: { where: { dibatalkan_pada: null }, orderBy: { tanggal: "asc" } },
  uji_lab: { where: { dibatalkan_pada: null }, orderBy: { tanggal_nd: "asc" } },
  riwayat: { where: { dibatalkan_pada: null }, orderBy: { urutan: "asc" } },
} satisfies Prisma.permohonanInclude;
export type Berkas = Prisma.permohonanGetPayload<{ include: typeof SERTA }>;

export type Hitungan = HasilJam & { acuan: AturanJam["acuan_jam"]; batasData: string | null; dataLewat: boolean; batasAmbil: string | null; /** Jatah hari kerja untuk memutus permohonan. */ jatah: number };

export function hitungan(b: Berkas, libur: HariLibur, pada = hariIni()): Hitungan {
  const aturan = b.aturan_jam as unknown as AturanJam;
  const selesai = isiAtauNull(b.tanggal_pksi ?? b.tanggal_tolak);
  const jam = hitungJam({
    jenis: b.jenis, aturan, tanggalLengkap: isi(b.tanggal_lengkap), selesai, hariIni: pada, libur,
    permintaanData: b.permintaan_data.map((d) => ({ tanggal: isi(d.tanggal), lengkap: isiAtauNull(d.tanggal_lengkap) })),
    ujiLab: b.uji_lab.map((u) => ({ nd: isi(u.tanggal_nd), shpib: isiAtauNull(u.tanggal_shpib) })),
  });
  const terbuka = !selesai ? b.permintaan_data.find((d) => !d.tanggal_lengkap) : undefined;
  const batas = terbuka ? isi(terbuka.batas) : null;
  return {
    ...jam, acuan: aturan.acuan_jam, jatah: aturan.batas_keputusan, batasData: batas, dataLewat: Boolean(batas && pada > batas),
    batasAmbil: selesai && b.ada_contoh && b.contoh_diminta ? batasAmbilContoh(selesai, aturan) : null,
  };
}

/** Makin kecil makin mendesak. */
export function kemendesakan(b: { status: Status }, h: Hitungan): number {
  if (sudahSelesai(b.status)) return 10_000;
  if (h.dataLewat) return -1000;
  if (h.sisa !== null) return h.sisa;
  return 1000; // hitungan sedang berhenti
}

export function langkahUntuk(p: PenggunaSesi, b: Berkas) {
  const lab = b.uji_lab.some((u) => !u.tanggal_shpib);
  return statusLanjutan(b.status, lab)
    .filter((ke) => bolehPindah(p, b, ke) && !(ke === "diterima_pelaksana" && !b.pelaksana_id))
    .map((ke) => ({ ke, nama: namaLangkah(ke, b.status), perluIsian: perluIsian(ke, b.status) }));
}

export const transaksi = <T>(f: (k: Koneksi) => Promise<T>) => db.$transaction(f, { timeout: 30_000, maxWait: 10_000 });
