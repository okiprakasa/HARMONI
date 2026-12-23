import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db, type Koneksi, type Prisma } from "@/lib/db";
import { Galat } from "@/lib/galat";
import type { Peran } from "@/lib/generated/prisma/enums";
import { adalahHariKerja, hariKerjaMulai, seninDari, tambahHariKalender, tambahHariKerja } from "@/lib/hari-kerja";
import { kabariPegawai } from "@/lib/notifikasi";
import { ambilLibur, ambilPengaturan } from "@/lib/pengaturan";
import type { PenggunaSesi } from "@/lib/sesi";
import { hariIni, isi, keDate, tglPanjang } from "@/lib/waktu";
import { simpanFaq, type IsianFaq } from "./faq";
import { transaksi } from "./permohonan";
import { opsional, wajib } from "./skema";

export const PERAN_TIKET: Peran[] = ["ptsp", "pelaksana", "kasi", "kasubdit"];
export const KETERANGAN_JAWABAN = "Jawaban ini bersifat bimbingan dan bukan penetapan klasifikasi. Penetapan hanya melalui PKSI sesuai PMK 194/PMK.04/2016.";

export const skemaTiket = z.object({ topik: wajib("Topik", 100), pertanyaan: wajib("Pertanyaan", 5000), id_nadine: opsional(20) });
export const skemaPesan = z.object({ isi: wajib("Pesan", 5000) });

export const SERTA_TIKET = {
  permohonan: { select: { id: true, id_nadine: true, seksi: true } },
  pembuat: { select: { nama: true } },
  petugas: { select: { id: true, nama: true, seksi: true } },
} satisfies Prisma.tiketInclude;

type Tiket = { nomor: number; petugas_id: string | null; status: string; dijawab_pada: Date | null; batas: Date };
export const namaTiket = (t: { nomor: number }) => `T-${t.nomor}`;
export const lewatTarget = (t: Tiket, pada = hariIni()) => t.status === "menunggu" && !t.dijawab_pada && isi(t.batas) < pada;
/** Petugas piketnya, atau Kasi. */
export const bolehMenjawab = (p: PenggunaSesi, t: Tiket) => t.status !== "selesai" && (p.peran === "kasi" || (p.peran === "pelaksana" && t.petugas_id === p.id));

/** Kasi seksi yang bersangkutan. Bila tidak ada, semua Kasi. */
async function kasiUntuk(k: Koneksi, seksi: string | null | undefined): Promise<string[]> {
  const semua = await k.pengguna.findMany({ where: { peran: "kasi", aktif: true }, select: { id: true, seksi: true } });
  const cocok = semua.filter((x) => seksi && x.seksi === seksi);
  return (cocok.length ? cocok : semua).map((x) => x.id);
}

/** Petugas yang masih aktif, atau Kasi bila tiketnya tidak dipegang siapa pun. */
async function penerima(k: Koneksi, t: { petugas_id: string | null; permohonan_id: string | null }): Promise<string[]> {
  const petugas = t.petugas_id ? await k.pengguna.findUnique({ where: { id: t.petugas_id }, select: { id: true, aktif: true, seksi: true } }) : null;
  if (petugas?.aktif) return [petugas.id];
  const berkas = !petugas && t.permohonan_id ? await k.permohonan.findUnique({ where: { id: t.permohonan_id }, select: { seksi: true } }) : null;
  return kasiUntuk(k, petugas?.seksi ?? berkas?.seksi);
}

const kabari = (k: Koneksi, ke: string, id: string, kalimat: string, kunci_unik?: string) =>
  kabariPegawai(k, ke, { judul: "Tanya analis", isi: `${kalimat} Buka HARMONI untuk melihatnya.`, tautan: `/tiket/${id}`, kunci_unik });

/** Mengunci baris tiket, supaya jawaban, pengalihan, dan penutupan tidak saling menimpa. */
async function kunciTiket(k: Koneksi, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Galat("Tiket tidak ditemukan.", 404);
  await k.$queryRaw`SELECT id FROM tiket WHERE id = ${id}::uuid FOR UPDATE`;
  const t = await k.tiket.findUnique({ where: { id } });
  if (!t) throw new Galat("Tiket tidak ditemukan.", 404);
  return t;
}
const tolakSelesai = (t: { status: string }) => {
  if (t.status === "selesai") throw new Galat("Tiket ini sudah selesai. Buat tiket baru untuk pertanyaan lain.", 409);
};

export async function buatTiket(k: Koneksi, d: z.output<typeof skemaTiket>, p: PenggunaSesi, tanggal = hariIni()) {
  const berkas = d.id_nadine ? await k.permohonan.findFirst({ where: { id_nadine: d.id_nadine, dibatalkan_pada: null }, select: { id: true, seksi: true } }) : null;
  if (d.id_nadine && !berkas) throw new Galat("ID Nadine ini tidak terdaftar. Periksa angkanya, atau kosongkan bila pertanyaannya umum.", 422, "id_nadine");
  const [libur, { target_jawab_hari }] = await Promise.all([ambilLibur(k), ambilPengaturan("tiket", k)]);
  // Tiket pada hari libur masuk ke petugas piket hari kerja berikutnya.
  const piket = await k.piket.findUnique({ where: { tanggal: keDate(hariKerjaMulai(tanggal, libur)) }, include: { pengguna: true } });
  const petugas = piket?.pengguna.aktif && piket.pengguna.peran === "pelaksana" ? piket.pengguna : null;
  const t = await k.tiket.create({
    data: {
      topik: d.topik, pertanyaan: d.pertanyaan, permohonan_id: berkas?.id ?? null, pembuat_id: p.id, petugas_id: petugas?.id ?? null,
      batas: keDate(tambahHariKerja(tanggal, target_jawab_hari, libur)),
    },
  });
  await catatAudit(k, p, "Membuat tiket", "tiket", t.id, null, { nomor: t.nomor, petugas: petugas?.nama ?? "Kasi" });
  for (const ke of await penerima(k, t)) await kabari(k, ke, t.id, `Ada tiket baru ${namaTiket(t)}.`);
  return { id: t.id };
}

export async function balasTiket(k: Koneksi, id: string, teks: string, p: PenggunaSesi) {
  const t = await kunciTiket(k, id);
  tolakSelesai(t);
  const jawaban = p.peran !== "ptsp";
  if (jawaban && !bolehMenjawab(p, t)) throw new Galat("Tiket ini dipegang petugas piket lain. Minta Kasi mengalihkannya kepada Anda.", 403);
  await k.pesan_tiket.create({ data: { tiket_id: id, penulis_id: p.id, isi: teks, jawaban } });
  await k.tiket.update({ where: { id }, data: jawaban ? { status: "dijawab", dijawab_pada: t.dijawab_pada ?? new Date() } : { status: "menunggu" } });
  await catatAudit(k, p, jawaban ? "Menjawab tiket" : "Menambah pesan tiket", "tiket", id, null, { nomor: t.nomor });
  if (jawaban) await kabari(k, t.pembuat_id, id, `Tiket ${namaTiket(t)} sudah dijawab.`);
  else for (const ke of await penerima(k, t)) await kabari(k, ke, id, `Ada pesan baru pada tiket ${namaTiket(t)}.`);
}

export async function alihkanTiket(k: Koneksi, id: string, petugas_id: string, p: PenggunaSesi) {
  const t = await kunciTiket(k, id);
  tolakSelesai(t);
  const baru = await k.pengguna.findFirst({ where: { id: petugas_id, peran: "pelaksana", aktif: true } });
  if (!baru) throw new Galat("Pilih pelaksana yang masih aktif.", 422, "petugas_id");
  if (t.petugas_id === baru.id) throw new Galat(`Tiket ini sudah dipegang ${baru.nama}.`, 409, "petugas_id");
  const lama = t.petugas_id && (await k.pengguna.findUnique({ where: { id: t.petugas_id }, select: { nama: true } }));
  await k.tiket.update({ where: { id }, data: { petugas_id: baru.id } });
  await catatAudit(k, p, "Mengalihkan tiket", "tiket", id, { petugas: lama ? lama.nama : "Kasi" }, { petugas: baru.nama });
  await kabari(k, baru.id, id, `Tiket ${namaTiket(t)} dialihkan kepada Anda.`);
}

export async function selesaikanTiket(k: Koneksi, id: string, p: PenggunaSesi) {
  const t = await kunciTiket(k, id);
  tolakSelesai(t);
  await k.tiket.update({ where: { id }, data: { status: "selesai" } });
  await catatAudit(k, p, "Menutup tiket", "tiket", id, { status: t.status }, { status: "selesai" });
}

/** Usulannya melewati persetujuan Kasi seperti FAQ lain. */
export async function jadikanFaq(k: Koneksi, id: string, pesan_id: string, d: IsianFaq, p: PenggunaSesi) {
  await kunciTiket(k, id);
  const m = await k.pesan_tiket.findFirst({ where: { id: pesan_id, tiket_id: id, jawaban: true } });
  if (!m) throw new Galat("Jawaban tidak ditemukan.", 404);
  if (m.faq_id) throw new Galat("Jawaban ini sudah diajukan menjadi FAQ.", 409);
  const f = await simpanFaq(k, null, d, p);
  await k.pesan_tiket.update({ where: { id: m.id }, data: { faq_id: f.id } });
  return f;
}

/** Dijalankan setiap hari. Tiket yang lewat target naik ke Kasi satu kali, petugasnya tetap bisa menjawab. */
export async function naikkanTiket(pada = hariIni()) {
  const lewat = await db.tiket.findMany({ where: { status: "menunggu", dijawab_pada: null, naik_pada: null, batas: { lt: keDate(pada) } }, include: SERTA_TIKET });
  for (const t of lewat)
    await transaksi(async (k) => {
      const { count } = await k.tiket.updateMany({ where: { id: t.id, naik_pada: null, dijawab_pada: null, status: "menunggu" }, data: { naik_pada: new Date() } });
      if (!count) return;
      for (const ke of await kasiUntuk(k, t.petugas?.seksi ?? t.permohonan?.seksi)) await kabari(k, ke, t.id, `Tiket ${namaTiket(t)} lewat target jawaban.`, `tiket-naik:${t.id}:${ke}`);
    });
}

/** Hari kerja dalam satu minggu beserta petugasnya. */
export async function jadwalMinggu(mulai: string) {
  const senin = seninDari(mulai);
  const libur = await ambilLibur();
  const tanggal = [0, 1, 2, 3, 4].map((n) => tambahHariKalender(senin, n));
  const piket = await db.piket.findMany({ where: { tanggal: { in: tanggal.map(keDate) } }, include: { pengguna: { select: { id: true, nama: true, aktif: true } } } });
  return { senin, hari: tanggal.map((t) => ({ tanggal: t, libur: !adalahHariKerja(t, libur), petugas: piket.find((x) => isi(x.tanggal) === t)?.pengguna ?? null })) };
}

export async function petugasHariIni() {
  const tanggal = hariKerjaMulai(hariIni(), await ambilLibur());
  const x = await db.piket.findUnique({ where: { tanggal: keDate(tanggal) }, include: { pengguna: { select: { id: true, nama: true, aktif: true } } } });
  return { tanggal, petugas: x?.pengguna.aktif ? x.pengguna : null };
}

export const skemaPiket = z.object({ hari: z.record(z.iso.date("Tanggal tidak dikenali."), z.union([z.uuid("Petugas tidak dikenali."), z.literal("")])) });

export async function simpanPiket(k: Koneksi, hari: Record<string, string>, p: PenggunaSesi) {
  const libur = await ambilLibur(k);
  const tanggal = Object.keys(hari).sort();
  if (!tanggal.length || tanggal.length > 5 || new Set(tanggal.map(seninDari)).size > 1) throw new Galat("Jadwal disimpan per minggu. Muat ulang halaman lalu coba lagi.", 422);
  const aktif = new Map((await k.pengguna.findMany({ where: { peran: "pelaksana", aktif: true }, select: { id: true, nama: true } })).map((x) => [x.id, x.nama]));
  const lama = new Map((await k.piket.findMany({ where: { tanggal: { in: tanggal.map(keDate) } }, include: { pengguna: { select: { nama: true } } } })).map((x) => [isi(x.tanggal), x]));
  const sebelum: Record<string, string> = {}, sesudah: Record<string, string> = {};
  for (const t of tanggal) {
    const ke = hari[t]!, dulu = lama.get(t);
    if ((dulu?.pengguna_id ?? "") === ke) continue;
    if (t < hariIni()) throw new Galat("Jadwal hari yang sudah lewat tidak bisa diubah.", 422, t);
    if (ke && !adalahHariKerja(t, libur)) throw new Galat(`${tglPanjang(t)} bukan hari kerja.`, 422, t);
    if (ke && !aktif.has(ke)) throw new Galat("Pilih pelaksana yang masih aktif.", 422, t);
    if (ke) await k.piket.upsert({ where: { tanggal: keDate(t) }, create: { tanggal: keDate(t), pengguna_id: ke }, update: { pengguna_id: ke } });
    else await k.piket.delete({ where: { tanggal: keDate(t) } });
    sebelum[t] = dulu?.pengguna.nama ?? "Kasi";
    sesudah[t] = aktif.get(ke) ?? "Kasi";
  }
  if (Object.keys(sesudah).length) await catatAudit(k, p, "Mengubah jadwal piket", "piket", null, sebelum, sesudah);
}
