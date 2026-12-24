import { z } from "zod";
import type { Koneksi } from "@/lib/db";
import { Galat } from "@/lib/galat";
import { opsional, wajib } from "./skema";
export const skemaPengguna = z
  .object({
    nama: wajib("Nama", 200), email: z.string().trim().toLowerCase().pipe(z.email("Alamat email tidak lengkap.")),
    peran: z.enum(["tu", "pelaksana", "kasi", "kasubdit", "direktur", "ptsp", "admin"]), seksi: opsional(100), aktif: z.boolean().default(true),
  })
  .refine((d) => !["pelaksana", "kasi"].includes(d.peran) || d.seksi, { path: ["seksi"], message: "Seksi wajib diisi untuk Pelaksana dan Kasi." });

/** Mengakhiri sesi dan menghentikan notifikasi di semua perangkat orang ini. */
export async function putusPerangkat(k: Koneksi, pengguna_id: string) {
  await k.sesi.deleteMany({ where: { pengguna_id } });
  await k.langganan_push.deleteMany({ where: { pengguna_id } });
  await k.telegram.deleteMany({ where: { pengguna_id } });
}

export const skemaBanyakPengguna = z.object({ daftar: wajib("Daftar pegawai", 20_000), peran: skemaPengguna.shape.peran, seksi: opsional(100) });
/** Satu orang per baris: nama dan email, boleh ditambah seksi. Pemisahnya tab dari Excel, koma, atau titik koma, dan urutannya bebas. */
export function bacaDaftarPengguna({ daftar, peran, seksi }: z.output<typeof skemaBanyakPengguna>) {
  const baris = daftar.split("\n").map((b, i) => ({ b: b.trim(), ke: i + 1 })).filter(({ b }) => b);
  if (baris.length > 200) throw new Galat("Paling banyak 200 orang sekali simpan.", 422, "daftar");
  const terlihat = new Set<string>();
  return baris.map(({ b, ke }) => {
    const salah = (teks: string) => new Galat(`Baris ${ke}: ${teks}`, 422, "daftar");
    // Tanda kurung siku berasal dari daftar alamat di aplikasi email. Tab didahulukan karena nama bergelar memuat koma.
    const email = /[^\s,;<>]+@[^\s,;<>]+/.exec(b)?.[0];
    if (!email) throw salah('alamat email tidak ditemukan. Tulis nama lalu email, misalnya "Analis Contoh, analis@contoh.go.id".');
    const letak = b.indexOf(email), rapi = (s: string) => s.replace(/^[\s,;<>"]+|[\s,;<>"]+$/g, "").replace(/\s+/g, " ");
    const depan = rapi(b.slice(0, letak)), belakang = b.slice(letak + email.length).split(/[\t;,>]/).map(rapi).filter(Boolean);
    const nama = depan || belakang.shift() || "";
    const hasil = skemaPengguna.safeParse({ nama, email, peran, seksi: belakang[0] ?? seksi });
    if (!hasil.success) throw salah(hasil.error.issues[0]!.message);
    if (terlihat.has(hasil.data.email)) throw salah(`${hasil.data.email} muncul lebih dari sekali.`);
    terlihat.add(hasil.data.email);
    return hasil.data;
  });
}
