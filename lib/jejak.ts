import { NAMA_TAHAP, STATUS, type Status, type Tahap } from "./status";
import { tglPanjang } from "./waktu";

export type Titik = { tanggal: string; judul: string; keterangan: string; catatan?: string; pelaku?: string };
export type Kejadian = { status: Status; tanggal: string };
export type Surat = { tanggal: string; batas: string };

/**
 * Garis jejak untuk pihak luar. Status internal yang berurutan dalam satu tahap digabung.
 * Tahap yang tidak pernah terjadi tidak muncul.
 */
export function jejakLuar(riwayat: Kejadian[], permintaan: Surat[]): (Titik & { tahap: Tahap })[] {
  const tahap: { tahap: Tahap; tanggal: string }[] = [];
  for (const r of riwayat) {
    const t = STATUS[r.status].tahap;
    if (tahap.at(-1)?.tahap !== t) tahap.push({ tahap: t, tanggal: r.tanggal });
  }
  let ke = 0;
  return tahap.map((t, i) => {
    const surat = t.tahap === "menunggu_data" ? permintaan[ke++] : undefined;
    return { ...t, judul: NAMA_TAHAP[t.tahap], keterangan: kalimat(t.tahap, t.tanggal, i === tahap.length - 1, surat) };
  });
}

function kalimat(tahap: Tahap, tanggal: string, sekarang: boolean, surat?: Surat): string {
  const tgl = tglPanjang(tanggal);
  switch (tahap) {
    case "diterima":
      return `Permohonan diterima pada ${tgl}.`;
    case "penelitian":
      return sekarang ? `Permohonan sedang diteliti sejak ${tgl}.` : `Permohonan diteliti mulai ${tgl}.`;
    case "menunggu_data":
      if (!surat) return "Menunggu data tambahan dari pemohon.";
      return sekarang
        ? `Menunggu data tambahan dari pemohon. Surat permintaan bertanggal ${tglPanjang(surat.tanggal)}, batas penyampaian ${tglPanjang(surat.batas)}.`
        : `Data tambahan diminta dengan surat bertanggal ${tglPanjang(surat.tanggal)}.`;
    case "uji_laboratorium":
      return sekarang
        ? `Barang contoh sedang diuji di laboratorium Bea dan Cukai sejak ${tgl}.`
        : `Barang contoh diuji di laboratorium Bea dan Cukai mulai ${tgl}.`;
    case "penyelesaian":
      return sekarang ? "Hasil penelitian sedang dalam proses persetujuan." : "Hasil penelitian masuk proses persetujuan.";
    case "terbit":
      return `Keputusan telah terbit pada ${tgl}.`;
    case "ditolak":
      return "Permohonan ditolak. Alasan tercantum dalam surat pemberitahuan.";
  }
}
