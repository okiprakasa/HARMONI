import type { Metadata } from "next";
import Link from "next/link";
import { TabBerkas } from "@/komponen/tab-cari";
import { DaftarTindak, TempelTopik } from "@/komponen/topik";
import { BuatTopik } from "@/komponen/form-topik";
import { Map3D } from "@/komponen/topik-3d";
import { db } from "@/lib/db";
import { PEMAKAI_TOPIK, terlihat, tindakTerbuka } from "@/lib/layanan/topik";
import { tandaTenggat } from "@/lib/pustaka/topik";
import { wajibPeran } from "@/lib/sesi";
import { hariIni, isi, isiAtauNull, tglPendek } from "@/lib/waktu";

export const metadata: Metadata = { title: "Topik" };
const HIDUP = { dibatalkan_pada: null };
export default async function DaftarTopik() {
  const p = await wajibPeran(...PEMAKAI_TOPIK), h = hariIni();
  const [topik, tindak] = await Promise.all([
    db.topik.findMany({
      where: terlihat(p), include: {
        pemilik: { select: { nama: true } }, _count: { select: { naskah: { where: HIDUP }, tindak: { where: { ...HIDUP, selesai_pada: null } } } },
        naskah: { where: { ...HIDUP, tanggal: { not: null } }, orderBy: { tanggal: "desc" }, take: 1, select: { tanggal: true, hal: true } }, tindak: { where: { ...HIDUP, selesai_pada: null, tenggat: { not: null } }, orderBy: { tenggat: "asc" }, take: 1, select: { tenggat: true } },
      },
    }),
    tindakTerbuka(p),
  ]);
  // Yang paling baru bergerak di atas.
  const urut = topik.sort((a, b) => (b.naskah[0]?.tanggal ?? b.dibuat_pada).getTime() - (a.naskah[0]?.tanggal ?? a.dibuat_pada).getTime());
  const milik = urut.filter((t) => t.pemilik_id === p.id), kelompok = [["Topik saya", milik.filter((t) => !t.selesai_pada)], ["Dibagikan rekan Klasbar", urut.filter((t) => t.pemilik_id !== p.id && !t.selesai_pada)], ["Sudah ditutup", urut.filter((t) => t.selesai_pada)]] as const;
  const Kartu = ({ t }: { t: (typeof topik)[number] }) => {
    const baru = t.naskah[0], tenggat = !t.selesai_pada && isiAtauNull(t.tindak[0]?.tenggat), tanda = tenggat ? tandaTenggat(tenggat, h) : null;
    return (
      <li><Link className="kartu-topik" href={`/topik/${t.id}`} prefetch={false}>
        <Map3D jumlah={t._count.naskah} selesai={Boolean(t.selesai_pada)} />
        <span className="isi-topik">
          <strong>{t.nama}</strong>
          <span className="redup kecil">{t._count.naskah} naskah{baru ? `, terakhir ${tglPendek(isi(baru.tanggal!))}` : ""}{t.pemilik_id === p.id ? (t.dibagikan ? ", dibagikan" : "") : `, dari ${t.pemilik.nama}`}</span>
          {baru && <span className="kecil hal-ringkas">{baru.hal}</span>}
          {t._count.tindak > 0 && <span className="kecil">{t._count.tindak} tindak lanjut{tanda && <>, terdekat <span className={`tanda ${tanda.gaya}`}>{tanda.teks.toLowerCase()}</span></>}</span>}
        </span>
      </Link></li>
    );
  };
  return (
    <div className="tumpuk">
      <TabBerkas kini="/topik" />
      <div className="rapat">
        <h1>Topik</h1>
        <p className="redup">Naskah Nadine tentang satu urusan dikumpulkan menurut tagnya, lengkap dengan tindak lanjutnya. Hanya Anda yang melihatnya, kecuali dibagikan ke Klasbar.</p>
      </div>
      <div className="baris">
        <TempelTopik milik={milik.map((t) => t.nama)} hariIni={h} utama />
        <BuatTopik />
      </div>
      {tindak.length > 0 && (
        <section className="lembar"><h2>Tindak lanjut terdekat</h2>
          <DaftarTindak ubah denganTopik butir={tindak.slice(0, 5).map((t) => ({ id: t.id, isi: t.isi, pelaku: t.pelaku, tenggat: isi(t.tenggat!), tanda: tandaTenggat(isi(t.tenggat!), h), selesai: false, topik: t.topik }))} />
        </section>
      )}
      {!topik.length && <p className="lembar">Belum ada topik. Saring daftar di Nadine dengan salah satu tag Anda, salin kartunya, lalu tempel di sini.</p>}
      {kelompok.filter(([, d]) => d.length).map(([judul, d]) => <section key={judul} className="rapat"><h2>{judul} ({d.length})</h2><ul className="daftar-topik">{d.map((t) => <Kartu key={t.id} t={t} />)}</ul></section>)}
    </div>
  );
}
