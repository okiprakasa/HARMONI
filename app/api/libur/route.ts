import { z } from "zod";
import { catatAudit } from "@/lib/audit";
import { Galat } from "@/lib/galat";
import { bacaTanggal } from "@/lib/layanan/impor";
import { geserBatas, transaksi } from "@/lib/layanan/permohonan";
import { tanggal, wajib } from "@/lib/layanan/skema";
import { ambilLibur } from "@/lib/pengaturan";
import { rute } from "@/lib/rute";
import { keDate, tanggalSah } from "@/lib/waktu";

const jenis = z.enum(["nasional", "cuti_bersama"]);
/** Satu baris per hari: tanggal, lalu keterangan. */
const daftar = wajib("Daftar hari libur", 5000).transform((s, c) =>
  s.split("\n").map((b) => b.trim()).filter(Boolean).map((b, i) => {
    const m = /^(\d{4}-\d{2}-\d{2}|\d{1,2}[/\-.]\d{1,2}[/\-.]\d{4}|\d{1,2}\s+[A-Za-z]+\s+\d{4})[\s,:\t]+(.{1,200})$/.exec(b);
    const t = m ? bacaTanggal(m[1]!) : "";
    if (!m || !tanggalSah(t)) {
      c.addIssue({ code: "custom", message: `Baris ${i + 1} tidak terbaca. Tulis tanggal lalu keterangan, misalnya "17 Agustus 2027 Hari Kemerdekaan".` });
      return z.NEVER;
    }
    return { tanggal: t, keterangan: m[2]!.trim() };
  }));

export const POST = rute({ peran: ["admin"], skema: z.object({ daftar, jenis }) }, ({ p, isi }) =>
  transaksi(async (k) => {
    const lama = await ambilLibur(k);
    const baru = isi.daftar.filter((h, i) => !lama.has(h.tanggal) && isi.daftar.findIndex((x) => x.tanggal === h.tanggal) === i);
    if (!baru.length) throw new Galat("Semua tanggal itu sudah tercatat.", 409, "daftar");
    await k.hari_libur.createMany({ data: baru.map((h) => ({ ...h, tanggal: keDate(h.tanggal), jenis: isi.jenis })) });
    const bergeser = await geserBatas(k, lama);
    await catatAudit(k, p, "Menambah hari libur", "hari_libur", null, null, { jenis: isi.jenis, hari: baru, batas_bergeser: bergeser });
    return { ditambah: baru.length };
  }),
);
export const DELETE = rute({ peran: ["admin"], skema: z.object({ tanggal: tanggal("Tanggal libur") }) }, ({ p, isi }) =>
  transaksi(async (k) => {
    const lama = await ambilLibur(k);
    const h = await k.hari_libur.delete({ where: { tanggal: keDate(isi.tanggal) } }).catch(() => { throw new Galat("Hari libur ini sudah dihapus.", 404); });
    const bergeser = await geserBatas(k, lama);
    await catatAudit(k, p, "Menghapus hari libur", "hari_libur", isi.tanggal, { keterangan: h.keterangan, jenis: h.jenis }, { batas_bergeser: bergeser });
  }),
);
/** Menyatakan daftar satu tahun sudah lengkap, atau mencabutnya. */
export const PUT = rute({ peran: ["admin"], skema: z.object({ tahun: z.number().int().min(2016).max(2100), lengkap: z.boolean() }) }, ({ p, isi }) =>
  transaksi(async (k) => {
    if (isi.lengkap) await k.tahun_libur.upsert({ where: { tahun: isi.tahun }, create: { tahun: isi.tahun }, update: {} });
    else await k.tahun_libur.deleteMany({ where: { tahun: isi.tahun } });
    await catatAudit(k, p, isi.lengkap ? "Menyatakan hari libur lengkap" : "Mencabut tanda hari libur lengkap", "hari_libur", String(isi.tahun));
  }),
);
