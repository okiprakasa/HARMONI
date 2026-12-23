// Data contoh. Semua nama, nomor, dan alamat di berkas ini fiktif.
import { db } from "@/lib/db";
import { daftarkan, pindahStatus, transaksi } from "@/lib/layanan/permohonan";
import { buatTiket, balasTiket } from "@/lib/layanan/tiket";
import { hariKerjaMulai, tambahHariKerja } from "@/lib/hari-kerja";
import { ambilLibur } from "@/lib/pengaturan";
import { skemaPermohonan, skemaStatus } from "@/lib/layanan/skema";
import type { Peran } from "@/lib/generated/prisma/enums";
import type { Status } from "@/lib/status";
import type { PenggunaSesi } from "@/lib/sesi";
import { hariIni, keDate } from "@/lib/waktu";
import { FAQ_AWAL } from "./faq-awal";

if (await db.pengguna.count()) {
  console.log("Basis data sudah berisi, data contoh tidak ditambahkan.");
  process.exit(0);
}

const PEGAWAI: [string, string, Peran, string?][] = [
  ["Admin Contoh", "admin", "admin"], ["Tata Usaha Contoh", "tu", "tu"],
  ["Analis Contoh Satu", "pelaksana1", "pelaksana", "Seksi Contoh I"], ["Analis Contoh Dua", "pelaksana2", "pelaksana", "Seksi Contoh I"],
  ["Analis Contoh Tiga", "pelaksana3", "pelaksana", "Seksi Contoh II"],
  ["Kepala Seksi Contoh I", "kasi1", "kasi", "Seksi Contoh I"], ["Kepala Seksi Contoh II", "kasi2", "kasi", "Seksi Contoh II"],
  ["Kasubdit Contoh", "kasubdit", "kasubdit"], ["Direktur Contoh", "direktur", "direktur"], ["Petugas PTSP Contoh", "ptsp", "ptsp"],
];
const orang: Record<string, PenggunaSesi> = {};
for (const [nama, akun, peran, seksi] of PEGAWAI) orang[akun] = await db.pengguna.create({ data: { nama, email: `${akun}@contoh.go.id`, peran, seksi } });

await db.hari_libur.createMany({ data: [
  { tanggal: keDate("2026-08-17"), keterangan: "Hari Kemerdekaan", jenis: "nasional" },
  { tanggal: keDate("2026-08-25"), keterangan: "Maulid Nabi", jenis: "nasional" },
] });
await db.faq.createMany({ data: FAQ_AWAL.map(([topik, pertanyaan, jawaban, dasar, catatan]) => ({ topik, pertanyaan, jawaban, dasar, catatan, status: "tayang" as const, mutakhir: keDate("2026-12-23") })) });

// Dua perusahaan berakun, untuk memastikan masing-masing hanya melihat permohonannya sendiri
for (const [i, nama, nomor_identitas] of [[1, "PT Rasa Nusantara Contoh", "CTH0001"], [2, "PT Tekstil Contoh Raya", "CTH0002"]] as const)
  await db.perusahaan.create({ data: { nama, nomor_identitas, pengguna: { create: { nama: `Wakil Importir Contoh ${i}`, email: `importir${i}@perusahaan.contoh`, peran: "importir" } } } });
await db.pengajuan_akun.create({ data: { nama: "Wakil Importir Contoh 3", email: "importir3@perusahaan.contoh", perusahaan: "PT Kimia Contoh Bersama", nomor_identitas: "CTH-0003" } });

type Langkah = [Status, string, { nomor?: string; pos_tetap?: string; alasan?: string; catatan?: string; nomor_ceisa?: string }?];
async function berkas(id_nadine: string, perusahaan: string, barang: string, diterima: string, pelaksana: string | null, langkah: Langkah[], lain: Record<string, unknown> = {}) {
  await transaksi(async (k) => {
    const d = skemaPermohonan.parse({
      id_nadine, perusahaan, nama_barang: barang, tanggal_diterima: diterima, tanggal_surat: diterima, nomor_surat: `CTH-${id_nadine.slice(-4)}/2026`,
      email: `pemohon-${id_nadine}@perusahaan.contoh`, alamat: "Jalan Contoh Nomor 1, Jakarta", pelabuhan: "Tanjung Priok", ...lain,
    });
    const { id } = await daftarkan(k, d, orang.tu!, { kabari: false });
    if (pelaksana) await k.permohonan.update({ where: { id }, data: { pelaksana_id: orang[pelaksana]!.id, seksi: orang[pelaksana]!.seksi } });
    if (lain.ada_contoh) await k.barang_contoh.create({ data: { permohonan_id: id, tanggal_terima: keDate(String(lain.contoh_terima)), jumlah: "2 kemasan" } });
    let dari: Status = "terdaftar";
    for (const [ke, tanggal, isi] of langkah) {
      const pelaku = ke === "dalam_disposisi" ? orang.tu! : orang[pelaksana!]!;
      await pindahStatus(k, id, skemaStatus.parse({ dari, ke, tanggal, ...isi }), pelaku, null, { kabari: false });
      dari = ke;
    }
  });
}

// Lampiran A kasus 1
await berkas("90001234", "PT Rasa Nusantara Contoh", "Susu Base Contoh 1L", "2026-08-06", "pelaksana1", [
  ["dalam_disposisi", "2026-08-06"], ["diterima_pelaksana", "2026-08-07"], ["pemeriksaan_awal", "2026-08-10"],
  ["uji_lab", "2026-08-12", { nomor: "ND-CTH-11/2026", nomor_ceisa: "CTH-LAB-0001" }], ["hasil_lab", "2026-09-09", { nomor: "SHPIB-CTH-01/2026" }],
  ["penyusunan_kajian", "2026-09-10", { catatan: "Kadar lemak nabati perlu dibandingkan dengan hasil lab." }], ["reviu", "2026-09-24"], ["persetujuan_direktur", "2026-09-29"],
  ["terbit", "2026-09-30", { nomor: "PKSI-CTH-01/2026", pos_tetap: "1901.90.99" }],
], { nomor_identitas: "CTH-0001", merek: "Contoh", ada_contoh: true, contoh_diminta: true, contoh_terima: "2026-08-10", pos_pendapat: "2202.99.90", uraian: "Minuman dasar susu dalam kemasan 1 liter. Mengandung susu skim dan lemak nabati." });
// Lampiran A kasus 2
await berkas("90001235", "PT Bahari Contoh Sejahtera", "Rumput Laut Olahan Contoh", "2026-08-06", "pelaksana2", [
  ["dalam_disposisi", "2026-08-06"], ["diterima_pelaksana", "2026-08-07"], ["permintaan_data", "2026-08-12", { nomor: "S-CTH-21/2026" }],
  ["pemeriksaan_awal", "2026-09-01"], ["penyusunan_kajian", "2026-09-08"], ["reviu", "2026-10-01"], ["persetujuan_direktur", "2026-10-07"], ["terbit", "2026-10-09", { nomor: "PKSI-CTH-02/2026", pos_tetap: "2106.90.99" }],
]);
// Lampiran A kasus 3
await berkas("90001236", "CV Aroma Contoh Mandiri", "Perisa Vanila Contoh", "2026-08-06", "pelaksana2", [
  ["diterima_pelaksana", "2026-08-07"], ["permintaan_data", "2026-08-12", { nomor: "S-CTH-22/2026" }],
]);
// Berkas lain supaya daftar dan dasbor terisi
await berkas("90001240", "PT Logam Contoh Abadi", "Baut Baja Contoh M12", "2026-10-26", "pelaksana1", [["diterima_pelaksana", "2026-10-27"], ["pemeriksaan_awal", "2026-10-29"], ["penyusunan_kajian", "2026-11-05"]]);
await berkas("90001241", "PT Kimia Contoh Bersama", "Resin Epoksi Contoh", "2026-11-16", "pelaksana1", [["dalam_disposisi", "2026-11-16"], ["diterima_pelaksana", "2026-11-17"], ["pemeriksaan_awal", "2026-11-18"], ["penyusunan_kajian", "2026-11-25"], ["reviu", "2026-12-14"]]);
await berkas("90001242", "PT Rasa Nusantara Contoh", "Krimer Nabati Contoh", "2026-11-23", "pelaksana1", [["diterima_pelaksana", "2026-11-24"], ["pemeriksaan_awal", "2026-11-25"], ["uji_lab", "2026-12-02", { nomor: "ND-CTH-40/2026" }]], { nomor_identitas: "CTH-0001", ada_contoh: true, contoh_diminta: false, contoh_terima: "2026-11-27" });
await berkas("90001243", "PT Elektronika Contoh Prima", "Modul Kamera Contoh", "2026-12-10", "pelaksana3", [["dalam_disposisi", "2026-12-10"], ["diterima_pelaksana", "2026-12-11"]]);
await berkas("90001244", "PT Tekstil Contoh Raya", "Kain Lapis Contoh", "2026-12-14", "pelaksana2", [["diterima_pelaksana", "2026-12-15"], ["permintaan_data", "2026-12-17", { nomor: "S-CTH-60/2026" }]], { nomor_identitas: "CTH-0002" });
await berkas("90001245", "CV Plastik Contoh Makmur", "Film Laminasi Contoh", "2026-12-21", null, [["dalam_disposisi", "2026-12-21"]]);
await berkas("90001246", "PT Farma Contoh Utama", "Kapsul Kosong Contoh", "2026-12-22", null, []);
await berkas("90001247", "PT Mesin Contoh Karya", "Pompa Celup Contoh", "2026-10-05", "pelaksana3", [["diterima_pelaksana", "2026-10-06"], ["pemeriksaan_awal", "2026-10-07"], ["penyusunan_kajian", "2026-10-12"], ["reviu", "2026-10-26"], ["persetujuan_direktur", "2026-10-30"], ["ditolak", "2026-11-03", { nomor: "S-CTH-41/2026", alasan: "Data teknis yang disampaikan tidak cukup untuk identifikasi barang." }]]);
// Piket dua minggu ke depan dan pertanyaan PTSP
const libur = await ambilLibur();
for (let i = 0, t = hariKerjaMulai(hariIni(), libur); i < 10; i++, t = tambahHariKerja(t, 1, libur)) await db.piket.create({ data: { tanggal: keDate(t), pengguna_id: orang[`pelaksana${(i % 3) + 1}`]!.id } });
const tanya = (topik: string, pertanyaan: string, id_nadine: string | null = null) => transaksi((k) => buatTiket(k, { topik, pertanyaan, id_nadine }, orang.ptsp!));
const { id: terjawab } = await tanya("Barang contoh", "Pemohon bertanya apakah barang contoh bisa dikirim lewat pos. Bagaimana sebaiknya dijawab?");
const pemegang = await db.tiket.findUniqueOrThrow({ where: { id: terjawab } });
const penjawab = Object.values(orang).find((x) => x.id === pemegang.petugas_id)!;
await transaksi((k) => balasTiket(k, terjawab, "Ya, bisa dikirim lewat pos. Cantumkan ID Nadine permohonan pada kemasan supaya mudah dicocokkan.", penjawab));
await tanya("Perkembangan permohonan", "Pemohon menanyakan apakah hasil uji lab sudah diterima untuk permohonan ini.", "90001242");
console.log("Data contoh dibuat. Akun masuk: tu, pelaksana1, kasi1, kasubdit, direktur, ptsp, admin, semuanya @contoh.go.id. Importir: importir1 dan importir2 @perusahaan.contoh");
await db.$disconnect();
