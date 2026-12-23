// Memeriksa hasil pulih: jumlah data, kunci rahasia, log audit, dan sidik setiap berkas.
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import path from "node:path";
import { db } from "@/lib/db";
import { dekripsi } from "@/lib/kripto";

const akar = path.join(process.env.FOLDER_CADANGAN ?? "/cadangan", "berkas");
const sidik = (f: string) => new Promise<string>((ya, tidak) => {
  const h = createHash("sha256");
  createReadStream(f).on("data", (d) => h.update(d)).on("end", () => ya(h.digest("hex"))).on("error", tidak);
});
let salah = 0;
console.log(`Permohonan ${await db.permohonan.count()}, riwayat ${await db.riwayat_status.count()}, kajian ${await db.kajian.count()}, tiket ${await db.tiket.count()}, pengguna ${await db.pengguna.count()}, log audit ${await db.log_audit.count()}.`);
const npwp = await db.importir.findFirst({ where: { npwp: { not: null } }, select: { npwp: true } });
if (npwp?.npwp) {
  try { dekripsi(npwp.npwp); console.log("Kunci rahasia cocok, NPWP bisa dibaca."); }
  catch { salah++; console.log("KUNCI_RAHASIA tidak cocok dengan cadangan ini. NPWP tidak bisa dibaca."); }
}
let jumlah = 0, setelah: string | undefined;
for (;;) {
  const d: { id: string; kunci_simpan: string; hash: string }[] = await db.dokumen.findMany({ select: { id: true, kunci_simpan: true, hash: true }, orderBy: { id: "asc" }, take: 500, ...(setelah && { cursor: { id: setelah }, skip: 1 }) });
  if (!d.length) break;
  setelah = d.at(-1)!.id;
  for (const x of d) {
    jumlah++;
    const s = await sidik(path.join(akar, x.kunci_simpan.slice(-2), x.kunci_simpan)).catch(() => null);
    if (s !== x.hash) { salah++; console.log(`Berkas ${x.id} ${s ? "berubah" : "tidak ada"} di cadangan.`); }
  }
}
console.log(`${jumlah} berkas dicocokkan.`);
console.log(salah ? `UJI PULIH GAGAL: ${salah} masalah.` : "UJI PULIH BERHASIL.");
await db.$disconnect();
process.exitCode = salah ? 1 : 0;
