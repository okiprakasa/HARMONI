import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { CeritaAlur } from "@/komponen/alur-3d";
import { Ikon } from "@/komponen/ikon";
import { PANDUAN } from "@/lib/panduan";
import { ambilPengguna } from "@/lib/sesi";
export const metadata: Metadata = { title: "Panduan" };

function Hp({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 200 260" role="img" aria-label={judul}>
      <rect x="20" y="4" width="160" height="252" rx="18" fill="#fff" stroke="#14294b" strokeWidth="2" />
      {children}
    </svg>
  );
}
const Garis = ({ y, w = 110, x = 40 }: { y: number; w?: number; x?: number }) => <rect x={x} y={y} width={w} height="7" rx="2" fill="#dde2ea" />;
const Sorot = (p: { x: number; y: number; w: number; h: number }) => <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="7" fill="none" stroke="#b5851f" strokeWidth="3" />;
const T = ({ x, y, children, putih, a = "start" }: { x: number; y: number; children: string; putih?: boolean; a?: "start" | "middle" }) => <text x={x} y={y} fontSize="10.5" fontWeight="600" fill={putih ? "#fff" : "#1b2433"} textAnchor={a}>{children}</text>;
const Halaman = () => <><rect x="21" y="44" width="158" height="22" fill="#14294b" /><T x={34} y={59} putih>HARMONI</T><Garis y={82} /><Garis y={98} w={90} /><rect x="40" y="118" width="70" height="20" rx="4" fill="#2a5699" /></>;
const Layar = () => <>{[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={38 + c * 44} y={40 + r * 54} width="32" height="32" rx="8" fill={r === 1 && c === 1 ? "#14294b" : "#dde2ea"} />))}<T x={98} y={114} putih a="middle">H</T><T x={98} y={138} a="middle">HARMONI</T><Sorot x={66} y={88} w={64} h={56} /></>;

const ANDROID: [string, ReactNode][] = [
  ["Buka HARMONI di Chrome, lalu ketuk menu titik tiga di kanan atas.", <Hp key="a" judul="Menu titik tiga di kanan atas Chrome"><Garis y={26} w={90} /><Halaman />{[24, 30, 36].map((y) => <circle key={y} cx="162" cy={y} r="2" fill="#1b2433" />)}<Sorot x={150} y={16} w={24} h={27} /></Hp>],
  ["Pilih \"Tambahkan ke layar utama\" atau \"Instal aplikasi\".", <Hp key="b" judul="Pilihan Tambahkan ke layar utama"><Halaman /><rect x="56" y="30" width="118" height="128" rx="6" fill="#fff" stroke="#8791a3" /><Garis x={66} y={44} w={70} /><Garis x={66} y={64} w={84} /><T x={64} y={96}>Tambahkan ke</T><T x={64} y={109}>layar utama</T><Garis x={66} y={130} w={76} /><Sorot x={59} y={82} w={112} h={34} /></Hp>],
  ["Ketuk Instal. Buka HARMONI dari ikonnya, masuk, lalu aktifkan notifikasi di menu Akun.", <Hp key="c" judul="Ikon HARMONI di layar utama"><Layar /></Hp>],
];
const IPHONE: [string, ReactNode][] = [
  ["Buka HARMONI di Safari, lalu ketuk tombol Bagikan. Di iOS terbaru, ketuk dulu tombol di kiri alamat situs, lalu pilih Bagikan.", <Hp key="d" judul="Tombol Bagikan di bagian bawah Safari"><Halaman /><path d="M21 216h158" stroke="#dde2ea" /><rect x="93" y="229" width="14" height="13" rx="2" fill="none" stroke="#2a5699" strokeWidth="2" /><path d="M100 236v-15m-4 4 4-4 4 4" fill="none" stroke="#2a5699" strokeWidth="2" /><Sorot x={84} y={217} w={32} h={31} /></Hp>],
  ["Pilih \"Tambah ke Layar Utama\". Bila belum terlihat, gulir ke bawah atau ketuk tanda panah ke bawah.", <Hp key="e" judul="Pilihan Tambah ke Layar Utama"><Halaman /><rect x="28" y="106" width="144" height="142" rx="10" fill="#fff" stroke="#8791a3" /><Garis y={122} w={80} /><Garis y={142} /><T x={38} y={176}>Tambah ke Layar Utama</T><Garis y={196} w={96} /><Garis y={216} w={70} /><Sorot x={31} y={160} w={138} h={26} /></Hp>],
  ["Ketuk Tambah. Buka HARMONI dari Layar Utama, masuk, lalu aktifkan notifikasi di menu Akun.", <Hp key="f" judul="Ikon HARMONI di Layar Utama"><Layar /></Hp>],
];
const Langkah = ({ isi }: { isi: [string, ReactNode][] }) => <ol className="langkah-gambar">{isi.map(([teks, gambar], i) => <li key={i}>{gambar}<p><strong>{i + 1}.</strong> {teks}</p></li>)}</ol>;

const Contoh = ({ jenis, bagian, isi }: { jenis: string; bagian: number; isi: ReactNode }) => (
  <span className={`cincin ${jenis}`} style={{ width: 52, height: 52 }} aria-hidden="true"><svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="21" /><circle className="isi-cincin" cx="25" cy="25" r="21" strokeDasharray={132} strokeDashoffset={132 * (1 - bagian)} /></svg>{isi}</span>
);

export default async function Panduan() {
  const p = await ambilPengguna(), pegawai = p && p.peran !== "importir";
  return (
    <div className="tumpuk" style={{ maxWidth: 860 }}>
      <div className="rapat"><h1>Panduan HARMONI</h1><p className="redup">Alur permohonan, cara kerja harian, dan cara memasang di HP.</p></div>
      <section className="lembar"><h2>Perjalanan satu permohonan</h2><CeritaAlur /></section>
      <section className="lembar">
        <h2>{p ? "Langkah kerja Anda" : "Cara melacak"}</h2>
        <ol className="langkah-peran">{PANDUAN[p?.peran ?? "publik"].map((l) => <li key={l.judul}><span className="wadah-ikon"><Ikon nama={l.ikon} /></span><div><h3>{l.judul}</h3><p className="kecil">{l.teks}</p>{l.ke && <Link className="kecil tautan-langkah" href={l.ke}>Buka<span className="sr"> {l.judul}</span></Link>}</div></li>)}</ol>
      </section>
      {pegawai && (
        <section className="lembar">
          <h2>Arti lingkaran</h2>
          <div className="arti">
            <div><Contoh jenis="aman" bagian={0.7} isi={<b>21</b>} /><p className="kecil">Sisa hari kerja. Sabtu, Minggu, dan hari libur tidak dihitung.</p></div>
            <div><Contoh jenis="mendekati" bagian={0.13} isi={<b>4</b>} /><p className="kecil">Kuning, sudah mendekati batas.</p></div>
            <div><Contoh jenis="lewat" bagian={1} isi={<b>2</b>} /><p className="kecil">Merah, sudah lewat batas sebanyak hari yang tertulis.</p></div>
            <div><Contoh jenis="berhenti" bagian={1} isi={<Ikon nama="lab" ukuran={22} />} /><p className="kecil">Sedang di lab atau menunggu data. Hitungan berhenti.</p></div>
          </div>
        </section>
      )}
      <div className="rapat" id="pasang"><h2>Pasang HARMONI di HP</h2><p className="redup">HARMONI dipasang langsung dari peramban, tanpa toko aplikasi. Setelah dipasang, tampilannya penuh satu layar.</p></div>
      <section className="lembar"><h3>Android, memakai Chrome</h3><Langkah isi={ANDROID} /></section>
      <section className="lembar"><h3>iPhone, memakai Safari</h3><Langkah isi={IPHONE} /><p className="peringatan" style={{ marginTop: 16 }}>Notifikasi di iPhone hanya jalan pada iOS 16.4 ke atas dan setelah HARMONI ditambahkan ke Layar Utama.</p></section>
    </div>
  );
}
