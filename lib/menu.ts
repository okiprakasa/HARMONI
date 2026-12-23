import type { Peran } from "@/lib/generated/prisma/enums";
export type Menu = { ke: string; nama: string };
const cari = { ke: "/cari", nama: "Cari" }, faq = { ke: "/faq", nama: "FAQ" }, akun = { ke: "/akun", nama: "Akun" };
const berkas = { ke: "/berkas", nama: "Berkas saya" }, dasbor = { ke: "/dasbor", nama: "Dasbor" };
/** Paling banyak empat pilihan, sesuai spesifikasi bagian 12. */
export const MENU: Record<Peran, Menu[]> = {
  tu: [cari, { ke: "/permohonan/baru", nama: "Daftarkan" }, faq, akun],
  pelaksana: [berkas, cari, faq, akun],
  kasi: [{ ke: "/berkas", nama: "Berkas seksi" }, dasbor, cari, akun],
  kasubdit: [dasbor, cari, faq, akun],
  direktur: [dasbor, cari, faq, akun],
  ptsp: [cari, faq, akun],
  admin: [{ ke: "/pengaturan", nama: "Pengaturan" }, { ke: "/pengaturan/audit", nama: "Log audit" }, faq, akun],
};
export const MENU_PUBLIK: Menu[] = [{ ke: "/", nama: "Lacak" }, faq, { ke: "/panduan", nama: "Pasang di HP" }, { ke: "/masuk", nama: "Masuk pegawai" }];
