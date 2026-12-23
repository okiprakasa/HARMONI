import { randomUUID } from "node:crypto";
import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { db, type Koneksi, type Prisma } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { penyimpanan } from "@/lib/penyimpanan";
import { bacaTanggal, JENIS_TAG, kenaliTag, posMasukAkal, rapiPos, tebakNama, type JenisTag } from "@/lib/pustaka/aturan";
import type { PenggunaSesi } from "@/lib/sesi";
import { digitPos, JENIS_ARSIP, JENIS_DOKUMEN } from "@/lib/status";
import { hariIni, keDate } from "@/lib/waktu";
import { ambilPadanan, hitungUlang } from "./ciri";
import { periksaBerkas } from "./dokumen";
import { kunciKajian, masaBerlaku, pastikanNomor, pokokKajian, uuidSah } from "./kajian";
import { transaksi } from "./permohonan";
import { periksaTayang } from "./ringkasan";
import { rapiNomor, wajib } from "./skema";

/** Satu berkas arsip. Tanpa kajian_id dibuatkan lembar baru yang menunggu diperiksa analis. */
export async function unggahArsip(p: PenggunaSesi, berkas: File, kajian_id: string | null) {
  const { isi, mime, hash } = await periksaBerkas(berkas);
  const kembar = await db.dokumen.findFirst({ where: { hash, dibatalkan_pada: null }, include: { kajian: { select: { nama_barang: true } }, permohonan: { select: { id_nadine: true } } } });
  if (kembar) throw new Galat(`Berkas ini sudah tersimpan ${kembar.kajian ? `pada lembar "${kembar.kajian.nama_barang}"` : `pada permohonan ${kembar.permohonan?.id_nadine}`}, sehingga tidak diunggah lagi.`, 409, "berkas");
  const kunci_simpan = randomUUID();
  await penyimpanan.simpan(kunci_simpan, isi);
  return transaksi(async (k) => {
    if (kajian_id) await kunciKajian(k, kajian_id);
    const id = kajian_id ?? (await k.kajian.create({ data: { nama_barang: tebakNama("", berkas.name), dibuat_oleh: p.id } })).id;
    const d = await k.dokumen.create({ data: { kajian_id: id, jenis: "arsip", nama_berkas: berkas.name.slice(-200), tipe: mime, ukuran: isi.length, hash, kunci_simpan, pemilik_id: p.id, status_baca: "menunggu" } });
    if (!kajian_id) await hitungUlang(k, id);
    await catatAudit(k, p, "Mengunggah berkas arsip", "dokumen", d.id, null, { kajian_id: id, ukuran: d.ukuran });
    return { id: d.id, kajian_id: id };
  }).catch(async (e: unknown) => {
    await penyimpanan.hapus(kunci_simpan).catch(() => {});
    if ((e as { code?: string }).code === "P2002") throw new Galat("Berkas yang sama baru saja diunggah.", 409, "berkas");
    throw e;
  });
}

// ---------- Tag ----------

export const skemaPutusanTag = z.object({ ids: z.array(z.uuid()).min(1, "Centang paling sedikit satu tag.").max(200), setuju: z.boolean() });
/** Tag yang disetujui ikut mengisi kolom lembar yang masih kosong. Isian analis tidak pernah ditimpa. */
export async function putuskanTag(k: Koneksi, kajian_id: string, d: z.output<typeof skemaPutusanTag>, p: PenggunaSesi) {
  const lembar = await kunciKajian(k, kajian_id);
  const tag = await k.tag.findMany({ where: { id: { in: d.ids }, kajian_id }, orderBy: { id: "asc" } });
  if (tag.length !== new Set(d.ids).size) throw new Galat("Daftar tagnya sudah berubah. Muat ulang halaman.", 409);
  await k.tag.updateMany({ where: { id: { in: d.ids } }, data: { status: d.setuju ? "disetujui" : "dibuang", diputuskan_oleh: p.id, diputuskan_pada: new Date() } });
  const isi: Prisma.kajianUpdateInput = {};
  if (d.setuju) {
    const nilai = (j: JenisTag) => tag.filter((t) => t.jenis === j).map((t) => t.nilai);
    if (!lembar.permohonan) {
      const nomor = nilai("nomor_pksi"), tanggal = nilai("tanggal_pksi").length === 1 ? bacaTanggal(nilai("tanggal_pksi")[0]!) : null, pos = nilai("pos_hs").map(digitPos).filter((x) => x.length === 8);
      if (!lembar.nomor_pksi && nomor.length === 1) {
        await pastikanNomor(k, rapiNomor(nomor[0]!), kajian_id);
        isi.nomor_pksi = rapiNomor(nomor[0]!);
      }
      if (!lembar.tanggal_pksi && tanggal && tanggal <= hariIni()) isi.tanggal_pksi = keDate(tanggal);
      // Satu pos 8 digit berarti jelas. Lebih dari satu biasanya pos yang dipertimbangkan, jadi analis yang memilih.
      if (!lembar.pos_tarif && pos.length === 1) isi.pos_tarif = pos[0]!;
    }
    for (const [j, kolom] of [["shpib", "nomor_shpib"], ["kumhs", "kumhs"], ["komposisi", "komposisi"], ["fungsi", "fungsi"], ["bentuk", "bentuk"]] as const)
      if (!lembar[kolom] && nilai(j).length) isi[kolom] = nilai(j).join(", ").slice(0, 500);
    if (Object.keys(isi).length) await k.kajian.update({ where: { id: kajian_id }, data: isi });
  }
  await hitungUlang(k, kajian_id);
  await catatAudit(k, p, d.setuju ? "Menyetujui tag" : "Membuang tag", "kajian", kajian_id, null, { tag: tag.map((t) => `${t.jenis}: ${t.nilai}`), ...(Object.keys(isi).length && { mengisi: Object.keys(isi) }) });
  return { terisi: Object.keys(isi).length };
}

export const skemaTagBaru = z.object({ jenis: z.enum(Object.keys(JENIS_TAG) as [JenisTag, ...JenisTag[]]), nilai: wajib("Isi tag", 120) });
export async function tambahTag(k: Koneksi, kajian_id: string, d: z.output<typeof skemaTagBaru>, p: PenggunaSesi) {
  await kunciKajian(k, kajian_id);
  if (d.jenis === "pos_hs" && ![4, 6, 8].includes(d.nilai.replace(/\D/g, "").length)) throw new Galat("Pos HS harus 4, 6, atau 8 digit.", 422, "nilai");
  if (d.jenis === "pos_hs" && !posMasukAkal(d.nilai)) throw new Galat("Pos HS tidak dikenali.", 422, "nilai");
  if (d.jenis === "tanggal_pksi" && !bacaTanggal(d.nilai)) throw new Galat("Tulis tanggalnya lengkap, misalnya 18 Mei 2022.", 422, "nilai");
  const nilai = d.jenis === "pos_hs" ? rapiPos(d.nilai) : d.nilai, putusan = { status: "disetujui" as const, diputuskan_oleh: p.id, diputuskan_pada: new Date() };
  await k.tag.upsert({ where: { kajian_id_jenis_nilai: { kajian_id, jenis: d.jenis, nilai } }, create: { kajian_id, jenis: d.jenis, nilai, asal: "analis", ...putusan }, update: putusan });
  await hitungUlang(k, kajian_id);
  await catatAudit(k, p, "Menambah tag", "kajian", kajian_id, null, { ...d, nilai });
}

// ---------- Berkas yang berkaitan ----------

/** Lembar atau permohonan lain dengan nomor PKSI atau SHPIB yang sama, supaya satu kasus tidak tersebar di beberapa lembar. */
export async function kaitan(ids: string[]): Promise<Map<string, { kajian?: { id: string; nama: string }; permohonan?: { id: string; id_nadine: string } }>> {
  const hasil = new Map<string, { kajian?: { id: string; nama: string }; permohonan?: { id: string; id_nadine: string } }>();
  const diri = await db.kajian.findMany({ where: { id: { in: ids }, permohonan_id: null, dibatalkan_pada: null }, select: { id: true, nomor_pksi: true, nomor_shpib: true, tag: { where: { jenis: { in: ["nomor_pksi", "shpib"] }, status: { not: "dibuang" } }, select: { nilai: true } } } });
  const nomorDari = new Map(diri.map((d) => [d.id, [...new Set([d.nomor_pksi, d.nomor_shpib, ...d.tag.map((t) => t.nilai)].filter((x): x is string => Boolean(x)))]]));
  const nomor = [...new Set([...nomorDari.values()].flat())];
  if (!nomor.length) return hasil;
  const [lembar, berkas] = await Promise.all([
    db.kajian.findMany({
      where: { dibatalkan_pada: null, OR: [{ nomor_pksi: { in: nomor } }, { nomor_shpib: { in: nomor } }, { permohonan: { nomor_pksi: { in: nomor } } }, { permohonan: { uji_lab: { some: { nomor_shpib: { in: nomor }, dibatalkan_pada: null } } } }, { tag: { some: { jenis: { in: ["nomor_pksi", "shpib"] }, status: { not: "dibuang" }, nilai: { in: nomor } } } }] },
      select: { id: true, nama_barang: true, nomor_pksi: true, nomor_shpib: true, permohonan: { select: { nomor_pksi: true, uji_lab: { where: { dibatalkan_pada: null }, select: { nomor_shpib: true } } } }, tag: { where: { jenis: { in: ["nomor_pksi", "shpib"] }, status: { not: "dibuang" } }, select: { nilai: true } } },
      orderBy: [{ permohonan_id: { sort: "asc", nulls: "last" } }, { dibuat_pada: "asc" }],
    }),
    db.permohonan.findMany({ where: { dibatalkan_pada: null, kajian: null, OR: [{ nomor_pksi: { in: nomor } }, { uji_lab: { some: { nomor_shpib: { in: nomor }, dibatalkan_pada: null } } }] }, select: { id: true, id_nadine: true, nomor_pksi: true, uji_lab: { where: { dibatalkan_pada: null }, select: { nomor_shpib: true } } } }),
  ]);
  const punya = (x: { nomor_pksi: string | null; nomor_shpib?: string | null; uji_lab?: { nomor_shpib: string | null }[] }) => [x.nomor_pksi, x.nomor_shpib, ...(x.uji_lab?.map((u) => u.nomor_shpib) ?? [])];
  const nomorLain = (x: { nomor_pksi: string | null; permohonan: { nomor_pksi: string | null } | null }) => x.permohonan?.nomor_pksi ?? x.nomor_pksi;
  for (const [id, daftar] of nomorDari) {
    if (!daftar.length) continue;
    // Yang lebih dulu ada menjadi tujuan, supaya dua lembar tidak saling menunjuk.
    const nomorSendiri = diri.find((x) => x.id === id)!.nomor_pksi;
    // Dua PKSI yang berbeda bisa memakai satu SHPIB, jadi lembarnya tidak digabungkan.
    const l = lembar.find((x) => !(nomorSendiri && nomorLain(x) && nomorLain(x) !== nomorSendiri) && [...punya(x), ...(x.permohonan ? punya(x.permohonan) : []), ...x.tag.map((t) => t.nilai)].some((n) => n && daftar.includes(n)));
    const b = berkas.find((x) => !(nomorSendiri && x.nomor_pksi && x.nomor_pksi !== nomorSendiri) && punya(x).some((n) => n && daftar.includes(n)));
    if (l && l.id !== id) hasil.set(id, { kajian: { id: l.id, nama: l.nama_barang } });
    else if (b) hasil.set(id, { permohonan: { id: b.id, id_nadine: b.id_nadine } });
  }
  return hasil;
}

const KOLOM_ISI = ["bentuk", "komposisi", "fungsi", "proses", "kemasan", "kumhs", "catatan_pos", "nomor_shpib", "data_teknis", "titik_kritis", "mudah_keliru"] as const;
/** Memindahkan berkas, tag, dan catatan ke lembar tujuan. Kolom tujuan yang sudah terisi tidak ditimpa, dan lembar asal ditarik, bukan dihapus. */
export async function gabungkan(k: Koneksi, dari: string, ke: string, p: PenggunaSesi) {
  if (dari === ke || !uuidSah(ke)) throw new Galat("Pilih lembar lain sebagai tujuan.", 422);
  // Dikunci berurutan supaya dua penggabungan bersilangan tidak saling menunggu.
  for (const id of [dari, ke].sort()) await kunciKajian(k, id);
  const a = await kunciKajian(k, dari), t = await kunciKajian(k, ke);
  if (a.permohonan && !a.permohonan.dibatalkan_pada) throw new Galat("Lembar ini tertaut ke permohonan, jadi tidak bisa digabungkan ke lembar lain. Gabungkan sebaliknya.", 409);
  const tahun = await masaBerlaku(k), nomorA = pokokKajian(a, tahun).nomor, nomorT = pokokKajian(t, tahun).nomor;
  if (nomorA && nomorT && nomorA !== nomorT) throw new Galat(`Kedua lembar punya nomor PKSI yang berbeda, ${nomorA} dan ${nomorT}, sehingga tidak bisa digabungkan.`, 409);
  await k.kajian.update({ where: { id: dari }, data: { dibatalkan_pada: new Date() } });
  const isi: Record<string, unknown> = {};
  for (const x of KOLOM_ISI) if (!t[x] && a[x]) isi[x] = a[x];
  if (!t.permohonan) for (const x of ["nomor_pksi", "tanggal_pksi", "pos_tarif"] as const) if (!t[x] && a[x]) isi[x] = a[x];
  // Tanda bahaya tidak boleh hilang karena digabungkan.
  for (const x of ["diganti_pada", "diganti_alasan", "tinjau_pada", "tinjau_alasan"] as const) if (!t[x] && a[x]) isi[x] = a[x];
  await k.kajian.update({ where: { id: ke }, data: isi });
  await k.dokumen.updateMany({ where: { kajian_id: dari }, data: { kajian_id: ke } });
  const ada = new Set((await k.tag.findMany({ where: { kajian_id: ke }, select: { jenis: true, nilai: true } })).map((x) => `${x.jenis}|${x.nilai}`));
  const pindah = (await k.tag.findMany({ where: { kajian_id: dari } })).filter((x) => !ada.has(`${x.jenis}|${x.nilai}`)).map((x) => x.id);
  await k.tag.updateMany({ where: { id: { in: pindah } }, data: { kajian_id: ke } });
  await k.catatan_belajar.updateMany({ where: { kajian_id: dari }, data: { kajian_id: ke } });
  const [posAsal, posTujuan] = await Promise.all([dari, ke].map((kajian_id) => k.pos_dipertimbangkan.findMany({ where: { kajian_id }, orderBy: { urutan: "asc" } }))) as [Awaited<ReturnType<typeof k.pos_dipertimbangkan.findMany>>, Awaited<ReturnType<typeof k.pos_dipertimbangkan.findMany>>];
  const sudahDipilih = posTujuan.some((x) => x.dipilih);
  await k.pos_dipertimbangkan.createMany({ data: posAsal.filter((x) => !posTujuan.some((y) => y.pos === x.pos)).map((x, i) => ({ kajian_id: ke, pos: x.pos, uraian: x.uraian, alasan: x.alasan, dipilih: x.dipilih && !sudahDipilih, urutan: posTujuan.length + i })) });
  if (!(await k.ringkasan.count({ where: { kajian_id: ke } }))) await k.ringkasan.updateMany({ where: { kajian_id: dari }, data: { kajian_id: ke } });
  const rujukan = await k.rujukan.findMany({ where: { kajian: { some: { id: dari } } }, select: { id: true } });
  if (rujukan.length) await k.kajian.update({ where: { id: ke }, data: { rujukan: { connect: rujukan } } });
  await hitungUlang(k, ke);
  await periksaTayang(k, ke);
  await catatAudit(k, p, "Menggabungkan lembar kajian", "kajian", ke, { dari, nama: a.nama_barang }, { mengisi: Object.keys(isi) });
  return { id: ke };
}

export async function tautkan(k: Koneksi, id: string, permohonan_id: string, p: PenggunaSesi) {
  const d = await kunciKajian(k, id);
  if (d.permohonan) throw new Galat("Lembar ini sudah tertaut ke permohonan.", 409);
  const b = uuidSah(permohonan_id) ? await k.permohonan.findFirst({ where: { id: permohonan_id, dibatalkan_pada: null, kajian: null } }) : null;
  if (!b) throw new Galat("Permohonan tidak ditemukan atau sudah punya lembar kajian.", 409);
  await k.kajian.update({ where: { id }, data: { permohonan_id, nomor_pksi: null, tanggal_pksi: null, pos_tarif: null } });
  await hitungUlang(k, id);
  await periksaTayang(k, id);
  await catatAudit(k, p, "Menautkan kajian ke permohonan", "kajian", id, { nomor_pksi: d.nomor_pksi, pos_tarif: d.pos_tarif }, { permohonan_id });
}

/** Membatalkan tautan yang keliru, atau yang permohonannya dibatalkan. Nomor penetapannya diisi lagi oleh analis. */
export async function lepaskan(k: Koneksi, id: string, p: PenggunaSesi) {
  const d = await kunciKajian(k, id);
  if (!d.permohonan) throw new Galat("Lembar ini tidak tertaut ke permohonan.", 409);
  await k.kajian.update({ where: { id }, data: { permohonan_id: null, diperiksa_pada: null, diperiksa_oleh: null } });
  await hitungUlang(k, id);
  await catatAudit(k, p, "Melepaskan kajian dari permohonan", "kajian", id, { permohonan_id: d.permohonan.id, id_nadine: d.permohonan.id_nadine }, null);
}

export const skemaJenisBerkas = z.object({ dokumen_id: z.uuid(), jenis: z.enum(["nota_pengantar", "shpib", "pksi", "arsip"], { error: "Jenis berkas belum dipilih." }) });
/** Hanya berkas arsip. Jenis berkas permohonan menentukan siapa yang boleh membukanya, jadi tidak diubah dari sini. */
export async function ubahJenis(k: Koneksi, kajian_id: string, d: z.output<typeof skemaJenisBerkas>, p: PenggunaSesi) {
  await kunciKajian(k, kajian_id);
  const lama = await k.dokumen.findFirst({ where: { id: d.dokumen_id, kajian_id, permohonan_id: null, dibatalkan_pada: null }, select: { jenis: true } });
  if (!lama) throw new Galat("Berkas arsip tidak ditemukan di lembar ini.", 404);
  await k.dokumen.update({ where: { id: d.dokumen_id }, data: { jenis: d.jenis } });
  await catatAudit(k, p, "Mengubah jenis berkas arsip", "dokumen", d.dokumen_id, { jenis: JENIS_DOKUMEN[lama.jenis] ?? JENIS_ARSIP[lama.jenis] }, { jenis: JENIS_DOKUMEN[d.jenis] ?? JENIS_ARSIP[d.jenis] });
}

/** Tag dari berkas yang ditarik tidak lagi punya bukti. Yang belum diputuskan hilang, yang sudah disetujui diperiksa lagi oleh analis. */
export async function lepasTagBerkas(k: Koneksi, kajian_id: string, dokumen_id: string) {
  await k.tag.deleteMany({ where: { dokumen_id, status: "usulan" } });
  await k.tag.updateMany({ where: { dokumen_id, status: "disetujui" }, data: { status: "usulan", diputuskan_oleh: null, diputuskan_pada: null } });
  // Berkas lain di lembar ini mungkin memuat tag yang sama.
  const padanan = await ambilPadanan(k);
  for (const x of await k.dokumen.findMany({ where: { kajian_id, dibatalkan_pada: null, status_baca: "terbaca" }, select: { id: true, teks: true } }))
    await k.tag.createMany({ data: kenaliTag(x.teks ?? "", padanan).map((t) => ({ ...t, asal: "aturan", kajian_id, dokumen_id: x.id })), skipDuplicates: true });
}

/** Berkasnya ikut ditarik supaya bisa diunggah ulang. Semuanya tetap tersimpan. */
export async function tarikKajian(k: Koneksi, id: string, alasan: string, p: PenggunaSesi) {
  const d = await kunciKajian(k, id);
  if (d.permohonan && !d.permohonan.dibatalkan_pada) throw new Galat("Lembar yang tertaut ke permohonan tidak bisa ditarik. Lepaskan dari permohonannya lebih dulu.", 409);
  await k.kajian.update({ where: { id }, data: { dibatalkan_pada: new Date() } });
  await k.dokumen.updateMany({ where: { kajian_id: id, permohonan_id: null, dibatalkan_pada: null }, data: { dibatalkan_pada: new Date() } });
  await catatAudit(k, p, "Menarik lembar kajian", "kajian", id, { nama: d.nama_barang }, { alasan });
}

export async function bacaUlang(k: Koneksi, kajian_id: string, dokumen_id: string, p: PenggunaSesi) {
  const d = await kunciKajian(k, kajian_id);
  const { count } = await k.dokumen.updateMany({ where: { id: dokumen_id, dibatalkan_pada: null, status_baca: { in: ["gagal", "terbaca", "tidak_perlu"] }, OR: [{ kajian_id }, ...(d.permohonan_id ? [{ permohonan_id: d.permohonan_id }] : [])] }, data: { status_baca: "menunggu", percobaan_baca: 0 } });
  if (!count) throw new Galat("Berkas ini sedang dibaca atau sudah ditarik.", 409);
  await catatAudit(k, p, "Meminta berkas dibaca ulang", "dokumen", dokumen_id);
}
