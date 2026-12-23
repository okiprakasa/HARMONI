"use client";
export default function Gagal({ reset }: { reset: () => void }) {
  return <div className="tumpuk sempit"><h1>Halaman belum bisa ditampilkan</h1><p>Ada gangguan di server. Data yang sudah tersimpan tidak hilang.</p><div><button className="tombol utama" onClick={reset}>Muat ulang halaman</button></div></div>;
}
