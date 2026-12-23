import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { wajibPeran } from "@/lib/sesi";
import { waktuLokal } from "@/lib/waktu";
export const metadata: Metadata = { title: "Log audit" };
const PER = 50;
export default async function Audit({ searchParams }: { searchParams: Promise<{ hal?: string }> }) {
  await wajibPeran("admin");
  const hal = Math.max(1, Math.trunc(Number((await searchParams).hal)) || 1);
  const [n, log] = await Promise.all([db.log_audit.count(), db.log_audit.findMany({ orderBy: { waktu: "desc" }, skip: (hal - 1) * PER, take: PER })]);
  const teks = (v: unknown) => (v ? JSON.stringify(v, null, 1).replace(/[{}"]/g, "").trim() : "");
  return (
    <div className="tumpuk">
      <div className="rapat"><h1>Log audit</h1><p className="redup">{n.toLocaleString("id-ID")} catatan. Log ini tidak bisa diubah atau dihapus.</p></div>
      <section className="lembar">
        <table className="lipat">
          <thead><tr><th>Waktu</th><th>Pelaku</th><th>Tindakan</th><th>Rincian</th></tr></thead>
          <tbody>{log.map((l) => <tr key={l.id}><td data-nama="Waktu">{waktuLokal(l.waktu)}</td><td data-nama="Pelaku">{l.pelaku}</td><td data-nama="Tindakan">{l.tindakan}</td><td data-nama="Rincian">{l.sebelum || l.sesudah ? <details><summary>Lihat</summary><div className="kecil" style={{ whiteSpace: "pre-line" }}>{l.sebelum ? `Sebelum:\n${teks(l.sebelum)}\n` : ""}{l.sesudah ? `Sesudah:\n${teks(l.sesudah)}` : ""}</div></details> : ""}</td></tr>)}</tbody>
        </table>
      </section>
      <div className="baris">{hal > 1 && <Link className="tombol" href={`?hal=${hal - 1}`}>Lebih baru</Link>}{hal * PER < n && <Link className="tombol" href={`?hal=${hal + 1}`}>Lebih lama</Link>}</div>
    </div>
  );
}
