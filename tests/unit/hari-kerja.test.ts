import { describe, expect, it } from "vitest";
import { adalahHariKerja, batasAmbilContoh, batasData, hariKerjaMulai, hitungHariKerja, hitungJam, seninDari, tambahHariKerja, type AturanJam, type MasukanJam } from "@/lib/hari-kerja";

const libur = new Set(["2026-08-17", "2026-08-25"]);
const aturan = (acuan_jam: AturanJam["acuan_jam"]): AturanJam => ({
  acuan_jam, batas_keputusan: 30, batas_data: 14, batas_ambil_contoh: 30, peringatan_kuning: 5,
});
const dasar: MasukanJam = {
  jenis: "baru", aturan: aturan("setelah_hasil_lab"), tanggalLengkap: "2026-08-06",
  permintaanData: [], ujiLab: [], selesai: null, hariIni: "2026-09-30", libur,
};

describe("Lampiran A, kasus 1: dengan uji lab", () => {
  const kasus = { ...dasar, ujiLab: [{ nd: "2026-08-12", shpib: "2026-09-09" }], selesai: "2026-09-30" };
  it("setelah_hasil_lab", () => {
    const j = hitungJam(kasus);
    expect(j).toMatchObject({ total: 37, lab: 18, hari: 15, batas: "2026-10-21", mulai: "2026-09-09", tanda: "aman" });
  });
  it("sesuai_bunyi_pmk", () => {
    const j = hitungJam({ ...kasus, aturan: aturan("sesuai_bunyi_pmk") });
    expect(j).toMatchObject({ total: 37, lab: 18, hari: 37, batas: "2026-09-21", tanda: "lewat" });
  });
  it("batas ambil barang contoh", () => {
    expect(batasAmbilContoh("2026-09-30", aturan("setelah_hasil_lab"))).toBe("2026-10-30");
  });
  it("berhenti selama di laboratorium, hanya pada setelah_hasil_lab", () => {
    const diLab = { ...dasar, ujiLab: [{ nd: "2026-08-12", shpib: null }], hariIni: "2026-08-20" };
    expect(hitungJam(diLab)).toMatchObject({ berhenti: "uji_lab", batas: null, hari: 4, lab: 5, total: 9 });
    expect(hitungJam({ ...diLab, aturan: aturan("sesuai_bunyi_pmk") })).toMatchObject({ berhenti: null, batas: "2026-09-21", hari: 9 });
  });
});

describe("Lampiran A, kasus 2: dengan permintaan data", () => {
  const permintaanData = [{ tanggal: "2026-08-12", lengkap: "2026-09-01" }];
  it("batas pemohon 14 hari kerja", () => expect(batasData("2026-08-12", aturan("setelah_hasil_lab"), libur)).toBe("2026-09-03"));
  it.each(["setelah_hasil_lab", "sesuai_bunyi_pmk"] as const)("batas keputusan pada %s", (a) => {
    expect(hitungJam({ ...dasar, aturan: aturan(a), permintaanData }).batas).toBe("2026-10-13");
  });
});

describe("Lampiran A, kasus 3: pemohon tidak melengkapi", () => {
  it("4 September adalah hari pertama setelah batas dan hitungan berhenti", () => {
    expect("2026-09-04" > batasData("2026-08-12", aturan("setelah_hasil_lab"), libur)).toBe(true);
    expect(hitungJam({ ...dasar, hariIni: "2026-09-04", permintaanData: [{ tanggal: "2026-08-12", lengkap: null }] }))
      .toMatchObject({ berhenti: "permintaan_data", batas: null });
  });
});

describe("aturan lain", () => {
  it("peninjauan tidak digeser permintaan data tetapi digeser hasil lab", () => {
    const p = { ...dasar, jenis: "peninjauan" as const, permintaanData: [{ tanggal: "2026-08-12", lengkap: "2026-09-01" }] };
    expect(hitungJam(p).batas).toBe("2026-09-21");
    const lab = [{ nd: "2026-08-12", shpib: "2026-09-09" }];
    expect(hitungJam({ ...p, ujiLab: lab }).batas).toBe("2026-10-21");
    expect(hitungJam({ ...p, ujiLab: lab, aturan: aturan("sesuai_bunyi_pmk") }).batas).toBe("2026-09-21");
  });
  it("lab dan permintaan data memakai kejadian terakhir", () => {
    const p = { ...dasar, ujiLab: [{ nd: "2026-08-12", shpib: "2026-09-09" }], permintaanData: [{ tanggal: "2026-09-10", lengkap: "2026-09-15" }] };
    expect(hitungJam(p).mulai).toBe("2026-09-15");
    expect(hitungJam({ ...p, permintaanData: [{ tanggal: "2026-08-10", lengkap: "2026-08-11" }] }).mulai).toBe("2026-09-09");
  });
  it("dua uji yang tumpang tindih tidak dihitung dua kali", () => {
    const u = { nd: "2026-08-12", shpib: "2026-09-09" };
    expect(hitungJam({ ...dasar, ujiLab: [u, u] }).lab).toBe(18);
  });
  it("kuning 5 hari kerja sebelum batas, merah setelah lewat", () => {
    const pada = (hariIni: string) => hitungJam({ ...dasar, hariIni }).tanda; // batas 21 September
    expect(pada("2026-09-11")).toBe("aman");
    expect(pada("2026-09-14")).toBe("mendekati");
    expect(pada("2026-09-21")).toBe("mendekati");
    expect(pada("2026-09-22")).toBe("lewat");
  });
  it("acuan pada akhir pekan mulai dihitung hari kerja berikutnya", () => {
    expect(tambahHariKerja("2026-08-15", 1, libur)).toBe("2026-08-18");
    expect(hitungHariKerja("2026-08-15", "2026-08-18", libur)).toBe(1);
  });
});

describe("piket dan jadwal mingguan", () => {
  it("tiket pada hari libur dilayani petugas hari kerja berikutnya", () => {
    expect(hariKerjaMulai("2026-08-14", libur)).toBe("2026-08-14");
    expect(hariKerjaMulai("2026-08-15", libur)).toBe("2026-08-18");
  });
  it("minggu dimulai hari Senin", () => {
    for (const t of ["2026-12-21", "2026-12-23", "2026-12-27"]) expect(seninDari(t)).toBe("2026-12-21");
    expect(seninDari("2027-01-01")).toBe("2026-12-28");
  });
});

it("hitungan cepat sama dengan hitungan satu per satu, untuk semua awal dan panjang rentang", () => {
  const awal = Date.UTC(2026, 6, 25), tgl = (n: number) => new Date(awal + n * 86_400_000).toISOString().slice(0, 10);
  for (let a = 0; a < 21; a++) {
    let n = 0;
    for (let b = a; b < 60; b++) {
      if (b > a && adalahHariKerja(tgl(b), libur)) n++;
      expect(hitungHariKerja(tgl(a), tgl(b), libur), `${tgl(a)} sampai ${tgl(b)}`).toBe(n);
    }
  }
  expect(hitungHariKerja("2026-08-20", "2026-08-10", libur)).toBe(0);
});
