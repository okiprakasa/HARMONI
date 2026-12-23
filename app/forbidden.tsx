import Link from "next/link";
export default function Ditolak() {
  return <div className="tumpuk sempit"><h1>Halaman ini bukan untuk peran Anda</h1><p>Akun Anda tidak berhak membuka halaman ini. Hubungi admin bila tugas Anda berubah.</p><p><Link href="/">Kembali ke halaman utama</Link></p></div>;
}
