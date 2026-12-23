import { z } from "zod";
import { bacaUlang, gabungkan, lepaskan, putuskanTag, skemaJenisBerkas, skemaPutusanTag, skemaTagBaru, tambahTag, tarikKajian, tautkan, ubahJenis } from "@/lib/layanan/arsip";
import { PENULIS, skemaKeadaan, ubahKeadaan } from "@/lib/layanan/kajian";
import { transaksi } from "@/lib/layanan/permohonan";
import { cabutRingkasan, putuskanRingkasan, simpanRingkasan, skemaPutusan, skemaRingkasan } from "@/lib/layanan/ringkasan";
import { wajib } from "@/lib/layanan/skema";
import { pasangRujukan } from "@/lib/layanan/sumber";
import { bangunkanAntrean } from "@/lib/notifikasi";
import { bacaSegera } from "@/lib/pekerjaan";
import { rute } from "@/lib/rute";
import { pilihAksi } from "@/lib/rute-aksi";

const alasan = z.object({ alasan: wajib("Alasan", 1000) });
export const POST = pilihAksi({
  tag: rute({ peran: PENULIS, skema: skemaPutusanTag }, ({ p, isi, params }) => transaksi((k) => putuskanTag(k, params.id, isi, p))),
  "tag-baru": rute({ peran: PENULIS, skema: skemaTagBaru }, ({ p, isi, params }) => transaksi((k) => tambahTag(k, params.id, isi, p))),
  keadaan: rute({ peran: PENULIS, skema: skemaKeadaan }, ({ p, isi, params }) => transaksi((k) => ubahKeadaan(k, params.id, isi, p))),
  gabung: rute({ peran: PENULIS, skema: z.object({ ke: z.uuid({ error: "Lembar tujuan belum dipilih." }) }) }, ({ p, isi, params }) => transaksi((k) => gabungkan(k, params.id, isi.ke, p))),
  tautkan: rute({ peran: PENULIS, skema: z.object({ permohonan_id: z.uuid() }) }, ({ p, isi, params }) => transaksi((k) => tautkan(k, params.id, isi.permohonan_id, p))),
  lepas: rute({ peran: PENULIS, skema: z.object({}) }, ({ p, params }) => transaksi((k) => lepaskan(k, params.id, p))),
  "jenis-berkas": rute({ peran: PENULIS, skema: skemaJenisBerkas }, ({ p, isi, params }) => transaksi((k) => ubahJenis(k, params.id, isi, p))),
  tarik: rute({ peran: PENULIS, skema: alasan }, ({ p, isi, params }) => transaksi((k) => tarikKajian(k, params.id, isi.alasan, p))),
  rujukan: rute({ peran: PENULIS, skema: z.object({ rujukan_id: z.uuid({ error: "Rujukan belum dipilih." }), pasang: z.boolean() }) }, ({ p, isi, params }) => transaksi((k) => pasangRujukan(k, params.id, isi, p))),
  "baca-ulang": rute({ peran: PENULIS, skema: z.object({ dokumen_id: z.uuid() }) }, async ({ p, isi, params }) => { await transaksi((k) => bacaUlang(k, params.id, isi.dokumen_id, p)); await bacaSegera(); }),
  ringkasan: rute({ peran: PENULIS, skema: skemaRingkasan }, async ({ p, isi, params }) => { await transaksi((k) => simpanRingkasan(k, params.id, isi, p)); void bangunkanAntrean(); }),
  "putuskan-ringkasan": rute({ peran: ["kasi", "kasubdit"], skema: skemaPutusan }, async ({ p, isi, params }) => { await transaksi((k) => putuskanRingkasan(k, params.id, isi, p)); void bangunkanAntrean(); }),
  "cabut-ringkasan": rute({ peran: ["kasi", "kasubdit"], skema: alasan }, ({ p, isi, params }) => transaksi((k) => cabutRingkasan(k, params.id, isi.alasan, p))),
});
