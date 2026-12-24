import type { NamaIkon } from "@/komponen/ikon";
import type { Peran } from "@/lib/generated/prisma/enums";
export type Menu = { ke: string; nama: string; ikon: NamaIkon; juga?: string[] };
/** Halaman Cari Klasbar punya dua bagian: permohonan dan pustaka. */
const cari: Menu = { ke: "/cari", nama: "Cari", ikon: "cari", juga: ["/pustaka"] }, faq: Menu = { ke: "/faq", nama: "FAQ", ikon: "tanya" }, akun: Menu = { ke: "/akun", nama: "Akun", ikon: "akun" };
const dasbor: Menu = { ke: "/dasbor", nama: "Dasbor", ikon: "dasbor" };
const tiket: Menu = { ke: "/tiket", nama: "Tanya analis", ikon: "tanya", juga: ["/faq/kelola"] };
/** Rincian permohonan menandai menu tempat orang itu biasa membukanya. */
const rincian = (m: Menu): Menu => ({ ...m, juga: [...(m.juga ?? []), "/permohonan"] });
/** Akun selalu bisa dibuka dari nama di kepala halaman. Paling banyak empat pilihan, sesuai spesifikasi bagian 12. */
export const MENU: Record<Peran, Menu[]> = {
  tu: [rincian(cari), { ke: "/permohonan/baru", nama: "Daftarkan", ikon: "daftar", juga: ["/impor"] }, { ke: "/importir", nama: "Importir", ikon: "importir" }, akun],
  pelaksana: [rincian({ ke: "/berkas", nama: "Berkas saya", ikon: "berkas", juga: ["/topik"] }), { ke: "/cari", nama: "Cari", ikon: "cari" }, { ke: "/pustaka", nama: "Pustaka", ikon: "pustaka" }, tiket],
  kasi: [rincian({ ke: "/berkas", nama: "Berkas seksi", ikon: "berkas", juga: ["/topik"] }), dasbor, tiket, cari],
  kasubdit: [rincian(dasbor), cari, faq, akun],
  direktur: [rincian(dasbor), cari, faq, akun],
  ptsp: [rincian(cari), { ...tiket, ikon: "surat" }, { ...faq, juga: ["/ringkasan"] }, akun],
  admin: [{ ke: "/pengaturan", nama: "Pengaturan", ikon: "atur", juga: ["/pustaka"] }, { ke: "/pengaturan/audit", nama: "Log audit", ikon: "riwayat" }, faq, akun],
  importir: [{ ke: "/saya", nama: "Permohonan", ikon: "berkas" }, faq, akun],
};
export const MENU_PUBLIK: Menu[] = [{ ke: "/", nama: "Lacak", ikon: "lacak" }, faq, { ke: "/panduan", nama: "Panduan", ikon: "bantuan" }, { ke: "/masuk", nama: "Masuk", ikon: "masuk", juga: ["/daftar"] }];
