// Satu-satunya tempat hitungan hari kerja. Semua tanggal berupa teks "YYYY-MM-DD" (kalender Asia/Jakarta).
// Jumlah hari dan acuan selalu datang dari tabel pengaturan lewat parameter `aturan`.

export type Tanggal = string;
export type AcuanJam = "setelah_hasil_lab" | "sesuai_bunyi_pmk";

export type AturanJam = {
  acuan_jam: AcuanJam;
  batas_keputusan: number;
  batas_data: number;
  batas_ambil_contoh: number;
  peringatan_kuning: number;
};

export type HariLibur = ReadonlySet<Tanggal>;

const SEHARI = 86_400_000;
const keMs = (t: Tanggal) => Date.parse(`${t}T00:00:00Z`);
const keTanggal = (ms: number): Tanggal => new Date(ms).toISOString().slice(0, 10);

export function tambahHariKalender(t: Tanggal, n: number): Tanggal {
  return keTanggal(keMs(t) + n * SEHARI);
}

export function adalahHariKerja(t: Tanggal, libur: HariLibur): boolean {
  const hari = new Date(keMs(t)).getUTCDay();
  return hari !== 0 && hari !== 6 && !libur.has(t);
}

/** Tanggal hari kerja ke-n. Hari ke-1 adalah hari kerja pertama setelah tanggal acuan. */
export function tambahHariKerja(acuan: Tanggal, n: number, libur: HariLibur): Tanggal {
  let ms = keMs(acuan);
  for (let sisa = n; sisa > 0; ) {
    ms += SEHARI;
    if (adalahHariKerja(keTanggal(ms), libur)) sisa--;
  }
  return keTanggal(ms);
}

/** Tanggal itu sendiri bila hari kerja, atau hari kerja berikutnya. */
export const hariKerjaMulai = (t: Tanggal, libur: HariLibur): Tanggal => tambahHariKerja(tambahHariKalender(t, -1), 1, libur);

/** Hari Senin pada minggu yang memuat tanggal itu. */
export const seninDari = (t: Tanggal): Tanggal => tambahHariKalender(t, -((new Date(keMs(t)).getUTCDay() + 6) % 7));

const KOSONG: HariLibur = new Set();
/** Banyaknya hari Senin sampai Jumat sejak Senin, 5 Januari 1970, sampai dengan tanggal itu. */
function mingguan(t: Tanggal): number {
  const hari = keMs(t) / SEHARI - 3; // 1 berarti Senin pertama itu
  const minggu = Math.floor((hari - 1) / 7);
  return minggu * 5 + Math.min(hari - minggu * 7, 5);
}

/** Banyaknya hari kerja setelah `dari` sampai dengan `sampai`. */
export function hitungHariKerja(dari: Tanggal, sampai: Tanggal, libur: HariLibur): number {
  if (sampai <= dari) return 0;
  // Senin sampai Jumat dihitung sekaligus, lalu dikurangi hari libur yang jatuh di dalamnya.
  let n = mingguan(sampai) - mingguan(dari);
  for (const l of libur) if (l > dari && l <= sampai && adalahHariKerja(l, KOSONG)) n--;
  return n;
}

export type MasukanJam = {
  jenis: "baru" | "peninjauan";
  aturan: AturanJam;
  tanggalLengkap: Tanggal;
  permintaanData: { tanggal: Tanggal; lengkap: Tanggal | null }[];
  ujiLab: { nd: Tanggal; shpib: Tanggal | null }[];
  selesai: Tanggal | null;
  hariIni: Tanggal;
  libur: HariLibur;
};

export type HasilJam = {
  /** Tanggal awal hitungan yang sedang berlaku. */
  mulai: Tanggal;
  /** Hari kerja menurut acuan yang berlaku. */
  hari: number;
  /** Hari kerja sejak permohonan lengkap. */
  total: number;
  /** Hari kerja di laboratorium. */
  lab: number;
  /** Batas keputusan, kosong selama hitungan berhenti. */
  batas: Tanggal | null;
  berhenti: "uji_lab" | "permintaan_data" | null;
  /** Sisa hari kerja sampai batas. Negatif bila sudah lewat. */
  sisa: number | null;
  tanda: "aman" | "mendekati" | "lewat";
};

export function hitungJam(m: MasukanJam): HasilJam {
  const akhir = m.selesai ?? m.hariIni;
  const pakaiLab = m.aturan.acuan_jam === "setelah_hasil_lab";
  // PMK 194/PMK.04/2016 Pasal 7 ayat (2): permintaan data tidak menggeser hitungan peninjauan.
  const pakaiData = m.jenis === "baru";

  let mulai = m.tanggalLengkap;
  const geser = (t: Tanggal | null) => {
    if (t && t > mulai) mulai = t;
  };
  if (pakaiData) m.permintaanData.forEach((p) => geser(p.lengkap));
  if (pakaiLab) m.ujiLab.forEach((u) => geser(u.shpib));

  const labTerbuka = pakaiLab ? m.ujiLab.find((u) => !u.shpib) : undefined;
  const dataTerbuka = pakaiData ? m.permintaanData.find((p) => !p.lengkap) : undefined;
  let berhenti: HasilJam["berhenti"] = null;
  let sampai = akhir;
  if (labTerbuka) {
    berhenti = "uji_lab";
    sampai = labTerbuka.nd;
  }
  if (dataTerbuka && (!labTerbuka || dataTerbuka.tanggal < labTerbuka.nd)) {
    berhenti = "permintaan_data";
    sampai = dataTerbuka.tanggal;
  }

  // Dua uji yang tumpang tindih tidak dihitung dua kali.
  const hariLab = new Set<Tanggal>();
  for (const u of m.ujiLab) {
    const ujung = u.shpib ?? akhir;
    for (let ms = keMs(u.nd) + SEHARI; ms <= keMs(ujung); ms += SEHARI) {
      const t = keTanggal(ms);
      if (adalahHariKerja(t, m.libur)) hariLab.add(t);
    }
  }

  const batas = berhenti ? null : tambahHariKerja(mulai, m.aturan.batas_keputusan, m.libur);
  let sisa: number | null = null;
  if (batas) {
    sisa = akhir <= batas ? hitungHariKerja(akhir, batas, m.libur) : -hitungHariKerja(batas, akhir, m.libur);
  }
  const lewat = batas !== null && akhir > batas;
  return {
    mulai,
    hari: hitungHariKerja(mulai, sampai, m.libur),
    total: hitungHariKerja(m.tanggalLengkap, akhir, m.libur),
    lab: hariLab.size,
    batas,
    berhenti,
    sisa,
    tanda: lewat ? "lewat" : !m.selesai && sisa !== null && sisa <= m.aturan.peringatan_kuning ? "mendekati" : "aman",
  };
}

/** Batas pemohon menyampaikan data: PMK 194/PMK.04/2016 Pasal 4 ayat (3). */
export const batasData = (tanggalSurat: Tanggal, aturan: AturanJam, libur: HariLibur) =>
  tambahHariKerja(tanggalSurat, aturan.batas_data, libur);

/** Batas ambil barang contoh: Lampiran huruf A dan huruf D PMK 194/PMK.04/2016. Hari kalender. */
export const batasAmbilContoh = (tanggalKeputusan: Tanggal, aturan: AturanJam) =>
  tambahHariKalender(tanggalKeputusan, aturan.batas_ambil_contoh);
