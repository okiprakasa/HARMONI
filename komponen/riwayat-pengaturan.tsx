import { db } from "@/lib/db";
import { isi, tglPanjang, waktuLokal } from "@/lib/waktu";
export async function RiwayatPengaturan({ kunci, tulis }: { kunci: string; tulis: (nilai: never) => string }) {
  const baris = await db.pengaturan.findMany({ where: { kunci }, orderBy: { urutan: "desc" }, take: 20 });
  const orang = new Map((await db.pengguna.findMany({ where: { id: { in: baris.flatMap((b) => b.pelaku_id ?? []) } }, select: { id: true, nama: true } })).map((o) => [o.id, o.nama]));
  return (
    <section className="lembar">
      <h2>Riwayat perubahan</h2>
      <table className="lipat">
        <thead><tr><th>Mulai berlaku</th><th>Nilai</th><th>Dasar tertulis</th><th>Dicatat</th></tr></thead>
        <tbody>{baris.map((b) => <tr key={b.id}><td data-nama="Mulai berlaku">{tglPanjang(isi(b.berlaku_mulai))}</td><td data-nama="Nilai">{tulis(b.nilai as never)}</td><td data-nama="Dasar tertulis">{b.dasar_tertulis}</td><td data-nama="Dicatat">{b.pelaku_id ? orang.get(b.pelaku_id) : "Nilai awal"}, {waktuLokal(b.dicatat_pada)}</td></tr>)}</tbody>
      </table>
    </section>
  );
}
