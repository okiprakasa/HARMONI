"use client";
export function KartuKode({ id_nadine, kode, terkirim }: { id_nadine: string; kode: string; terkirim?: boolean }) {
  return (
    <div className="cetak">
      <h2>Kode verifikasi permohonan</h2>
      <dl className="data"><dt>ID Nadine</dt><dd className="kode">{id_nadine}</dd><dt>Kode verifikasi</dt><dd className="kode" data-uji="kode">{kode}</dd></dl>
      <p className="kecil">Lacak permohonan di halaman utama HARMONI dengan ID Nadine dan kode ini. Jangan berikan kode kepada pihak lain.</p>
      <p className="kecil redup jangan-cetak">{terkirim ? "Kode juga dikirim ke email pemohon. " : ""}Kode hanya tampil sekali di sini. Cetak sebelum menutup halaman.</p>
      <div className="jangan-cetak"><button type="button" className="tombol" onClick={() => print()}>Cetak kode</button></div>
    </div>
  );
}
