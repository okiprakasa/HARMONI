// Membuat admin pertama di server yang masih kosong: tsx scripts/admin-pertama.ts "Nama" alamat@email
import { z } from "zod";
import { catatAudit, SISTEM } from "@/lib/audit";
import { db } from "@/lib/db";
import { transaksi } from "@/lib/layanan/permohonan";
import { ambilPengaturan } from "@/lib/pengaturan";
import { hariIni, keDate } from "@/lib/waktu";

const d = z.object({ nama: z.string().trim().min(3), email: z.email().transform((e) => e.toLowerCase()) }).safeParse({ nama: process.argv[2], email: process.argv[3] });
if (!d.success) { console.error('Tulis nama dan alamat emailnya: ./server/harmoni admin "Nama Lengkap" nama@alamat'); process.exit(1); }
const { nama, email } = d.data, domain = email.split("@")[1]!;
const hasil = await transaksi(async (k) => {
  const ada = await k.pengguna.findMany({ where: { peran: "admin", aktif: true } });
  // Alamat yang salah ketik masih bisa dibetulkan selama adminnya belum pernah masuk.
  const pernah = await k.log_audit.count({ where: { tindakan: "Masuk", pelaku_id: { in: ada.map((x) => x.id) } } });
  if (ada.length > 1 || pernah) return null;
  const p = ada[0] ? await k.pengguna.update({ where: { id: ada[0].id }, data: { nama, email } }) : await k.pengguna.create({ data: { nama, email, peran: "admin" } });
  await catatAudit(k, SISTEM, ada[0] ? "Membetulkan admin pertama dari server" : "Membuat admin pertama dari server", "pengguna", p.id);
  // Kode masuk hanya dikirim ke domain email dinas. Tanpa ini, admin pertama tidak akan pernah bisa masuk untuk mengaturnya.
  const masuk = await ambilPengaturan("masuk", k);
  if (!masuk.domain_pegawai.includes(domain)) {
    const lama = ada[0]?.email.split("@")[1];
    const domain_pegawai = [...masuk.domain_pegawai.filter((x) => x !== "contoh.go.id" && x !== lama), domain];
    const r = await k.pengaturan.create({ data: { kunci: "masuk", nilai: { ...masuk, domain_pegawai }, berlaku_mulai: keDate(hariIni()), dasar_tertulis: "Domain email admin pertama, dari server" } });
    await catatAudit(k, SISTEM, "Mengubah pengaturan", "pengaturan", r.id, { domain_pegawai: masuk.domain_pegawai }, { domain_pegawai });
  }
  return ada[0] ? "dibetulkan" : "dibuat";
});
console.log(hasil ? `Admin ${nama} ${hasil}. Masuk dengan kode yang dikirim ke ${email}. Domain email dinas: ${domain}. Domain lain bisa ditambahkan di Pengaturan.` : "Sudah ada admin yang pernah masuk. Tambahkan atau ubah admin dari halaman Pengaturan.");
await db.$disconnect();
process.exit(hasil ? 0 : 1);
