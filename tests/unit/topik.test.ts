import { describe, expect, it } from "vitest";
import { bacaIsiNaskah, bacaKartu, jenisNaskah, kelompokTag, kunciNaskah, naskahTertutup, rapiTag, yangDiganti } from "@/lib/pustaka/topik";

const HARI = "2026-12-24";
/** Susunan teks kartu di daftar Nadine. Nomor, hal, dan tagnya fiktif. */
const kartu = (nomor: string, urgensi: string, tgl: string, hal: string, id: string, ...tag: string[]) =>
  [nomor, urgensi, tgl, hal, "Subdirektorat Contoh", `ID: ${id}`, "content_copy", ...(tag.length ? ["TagND:", ...tag] : []), ""].join("\n");

describe("kartu Nadine untuk Topik", () => {
  it("membaca nomor, urgensi, tanggal, hal, dan tag tiap kartu tanpa tertukar", () => {
    const { kartu: k, tagTersisa } = bacaKartu([
      kartu("UND-101/CTH.5/2026", "Sangat Segera", "23 Des", "Undangan Rapat Pembahasan Pupuk Contoh ... selengkapnya", "70000001", "TOPIK_A", "Rapat", "+2 lainnya"),
      kartu("-", "Biasa", "22 Des", "Konsep tanggapan atas usulan pupuk contoh", "70000002", "TOPIK_A"),
      kartu("S-7/CTH 5/2026 (Revs)", "Segera", "02 Jan 2026", "Permintaan masukan rancangan aturan contoh", "70000003"),
    ].join(""), HARI);
    expect(k.map((x) => [x.nomor, x.urgensi, x.tanggal, x.id_nadine, x.tag])).toEqual([
      ["UND-101/CTH.5/2026", "Sangat Segera", "2026-12-23", "70000001", ["TOPIK_A", "Rapat"]],
      [null, "Biasa", "2026-12-22", "70000002", ["TOPIK_A"]],
      ["S-7/CTH 5/2026 (REVS)", "Segera", "2026-01-02", "70000003", []],
    ]);
    expect(k.map((x) => x.hal)).toEqual(["Undangan Rapat Pembahasan Pupuk Contoh", "Konsep tanggapan atas usulan pupuk contoh", "Permintaan masukan rancangan aturan contoh"]);
    expect(tagTersisa).toBe(1);
  });
  it("tag bernama Penting atau Segera tidak dikira kepala kartu berikutnya", () => {
    const { kartu: k } = bacaKartu(kartu("ND-1/CTH/2026", "Biasa", "20 Des", "Hasil rapat contoh satu", "70000011", "Penting", "TOPIK_A") + kartu("ND-2/CTH/2026", "Biasa", "19 Des", "Hasil rapat contoh dua", "70000012", "Segera"), HARI);
    expect(k.map((x) => [x.nomor, x.tag])).toEqual([["ND-1/CTH/2026", ["Penting", "TOPIK_A"]], ["ND-2/CTH/2026", ["Segera"]]]);
  });
  it("naskah rahasia dan terbatas dibuang beserta tagnya, dalam semua bentuk tandanya", () => {
    const teks = kartu("R-1/CTH/2026", "Rahasia", "20 Des", "Hal yang tidak boleh terbaca", "70000021", "TAG_RAHASIA") + kartu("ND-3/CTH/2026", "Segera", "20 Des", "Hal terbatas\nTerbatas", "70000022", "TAG_TERBATAS")
      + kartu("lock\nND-4/CTH/2026", "Biasa", "20 Des", "Hal bergembok", "70000023", "TAG_GEMBOK") + kartu("ND-5/CTH/2026", "Biasa", "20 Des", "Hal terbuka", "70000024", "TOPIK_A") + kartu("R-2/CTH/2026 Sangat Rahasia", "Segera", "20 Des", "Hal lain", "70000025");
    const h = bacaKartu(teks, HARI);
    expect(h.kartu.map((x) => [x.hal, x.tag])).toEqual([["Hal terbuka", ["TOPIK_A"]]]);
    expect(h.tertutup).toBe(4);
  });
  it.each([
    ["di atas nomor", ["lock", "ND-4/CTH/2026", "Biasa"]], ["di antara nomor dan urgensi", ["ND-4/CTH/2026", "lock", "Biasa"]], ["sesudah urgensi", ["ND-4/CTH/2026", "Biasa", "lock_outline"]],
    ["sebaris di depan nomor", ["lock ND-4/CTH/2026", "Biasa"]], ["sebaris di belakang nomor", ["ND-4/CTH/2026 lock", "Biasa"]], ["menempel di nomor", ["lockND-4/CTH/2026 Biasa"]],
    ["berupa kata di atas nomor", ["Rahasia", "ND-4/CTH/2026", "Biasa"]], ["pada naskah belum bernomor", ["Terbatas", "-", "Biasa"]], ["sebaris di depan urgensi", ["ND-4/CTH/2026", "lock Biasa"]], ["sebaris di belakang urgensi", ["ND-4/CTH/2026", "Biasa lock"]], ["berupa kata di depan urgensi", ["ND-4/CTH/2026", "Rahasia Biasa"]],
    ["berupa kata di belakang urgensi", ["-", "Biasa Terbatas"]], ["di baris tanggal", ["ND-4/CTH/2026", "Biasa"], "20 Des lock"], ["berupa kata di baris tanggal", ["ND-4/CTH/2026", "Biasa"], "20 Des Rahasia"], ["di ujung hal", ["ND-4/CTH/2026", "Biasa"], "20 Des", "Hal bergembok lock_outline"],
    ["terpisah baris lain", ["lock", "Unit Contoh", "ND-4/CTH/2026", "Biasa"]],
  ])("naskah bertanda tertutup %s dibuang, dan tidak meninggalkan jejak di kartu sebelumnya", (_, kepala, tanggal = "20 Des", hal = "Hal bergembok") => {
    const tutup = [...kepala, tanggal, hal, "Subdirektorat Contoh", "ID: 70000062", "content_copy", "TagND:", "TAG_GEMBOK", ""].join("\n"), buka = kartu("ND-1/CTH/2026", "Biasa", "20 Des", "Hal terbuka", "70000061", "TOPIK_A");
    const sesudah = kartu("ND-7/CTH/2026", "Biasa", "19 Des", "Hal berikutnya", "70000063", "TOPIK_B");
    const h = bacaKartu(buka + tutup + sesudah, HARI);
    expect(h.tertutup).toBe(1);
    expect(h.kartu.map((x) => [x.nomor, x.hal])).toEqual([["ND-1/CTH/2026", "Hal terbuka"], ["ND-7/CTH/2026", "Hal berikutnya"]]);
    expect(JSON.stringify(h.kartu)).not.toMatch(/ND-4|lock|gembok|rahasia|terbatas/i);
    expect(bacaKartu(tutup, HARI)).toMatchObject({ kartu: [], tertutup: 1 });
  });
  it("hal dan tag yang hanya mirip tanda rahasia tidak ikut dibuang", () => {
    const hal = ["Terbatas pada barang contoh", "Rahasia dagang contoh", "Undangan rapat terbatas", "Lockdown pelabuhan contoh", "Data padlock"], tag = ["Impor Terbatas", "Lockset", "padlock"];
    const h = bacaKartu(hal.map((x, i) => kartu(`ND-${i + 1}/CTH/2026`, "Biasa", "20 Des", x, `7000008${i}`, ...tag)).join(""), HARI);
    expect(h.kartu.map((x) => [x.hal, x.tag])).toEqual(hal.map((x) => [x, tag]));
    expect(h.tertutup).toBe(0);
  });
  it("gembok di antara ID dan tag membuang kartu pemilik tag itu", () => {
    const h = bacaKartu(kartu("ND-1/CTH/2026", "Biasa", "20 Des", "Hal bergembok", "70000071", "TOPIK_A").replace("TagND:", "lock\nTagND:") + kartu("ND-2/CTH/2026", "Biasa", "19 Des", "Hal terbuka", "70000072", "TOPIK_A"), HARI);
    expect(h.kartu.map((x) => x.hal)).toEqual(["Hal terbuka"]);
    expect(h.tertutup).toBe(1);
  });
  it("satu surat lewat dua disposisi menjadi satu naskah, dan tagnya digabung", () => {
    const { kartu: k } = bacaKartu(kartu("ND-9/CTH/2026", "Biasa", "21 Des", "Hasil rapat contoh", "70000031", "TOPIK_A") + kartu("ND-9/CTH/2026", "Biasa", "20 Des", "Hasil rapat contoh", "70000032", "TOPIK_B"), HARI);
    expect(k).toHaveLength(1);
    expect(k[0]!.tag).toEqual(["TOPIK_A", "TOPIK_B"]);
  });
  it("tahun yang tidak tertulis diambil dari nomornya, dan yang meragukan dikosongkan", () => {
    const { kartu: k } = bacaKartu(kartu("ND-1/CTH/2025", "Biasa", "10 Nov", "Hasil satu", "70000041") + kartu("ND-2/CTH/2025", "Biasa", "10 Jan", "Hasil dua", "70000042") + kartu("ND-3/CTH/2026", "Biasa", "10 Nov", "Hasil tiga", "70000043"), HARI);
    expect(k.map((x) => x.tanggal)).toEqual(["2025-11-10", null, "2026-11-10"]);
  });
  it("teks lain tidak dikira kartu", () => expect(bacaKartu("Catatan rapat biasa tanpa kartu.\nBaris kedua.", HARI).kartu).toEqual([]));
  it("kelompok tag menyamakan cara menulis dan mengurutkan yang terbanyak", () => {
    const { kartu: k } = bacaKartu(kartu("ND-1/CTH/2026", "Biasa", "20 Des", "Hasil satu", "70000051", "Topik B") + kartu("ND-2/CTH/2026", "Biasa", "19 Des", "Hasil dua", "70000052", "TOPIK_B", "TOPIK_A"), HARI);
    expect(kelompokTag(k).map((g) => [rapiTag(g.nama), g.kartu.length])).toEqual([["topikb", 2], ["topika", 1]]);
  });
});

it("jenis naskah ditentukan kata pembukanya", () => {
  const C: [string, string][] = [
    ["Undangan Rapat Pembahasan Hasil Survei Contoh", "undangan"], ["Perubahan Jadwal Rapat Pupuk Contoh", "jadwal"], ["Penundaan Undangan Rapat Contoh", "jadwal"], ["Penyampaian Hasil Rapat Pupuk Contoh", "hasil"],
    ["Permintaan Masukan atas Rancangan Peraturan Contoh", "permintaan"], ["Tanggapan atas Permintaan Data Contoh", "tanggapan"], ["Rancangan Peraturan Contoh", "aturan"], ["Data pupuk contoh", "lain"],
  ];
  expect(C.map(([h]) => jenisNaskah(h))).toEqual(C.map(([, j]) => j));
});

describe("naskah yang sudah diganti", () => {
  const n = (id: string, nomor: string, hal: string, tanggal: string, rujukan: string[] = []) => ({ id, kunci: kunciNaskah(nomor, null), hal, jenis: jenisNaskah(hal), tanggal, rujukan });
  it("pasti bila nomornya dirujuk atau direvisi, dugaan bila hanya judulnya yang mirip", () => {
    const h = yangDiganti([
      n("a", "UND-1/CTH/2026", "Undangan Rapat Tarif Pupuk Contoh", "2026-12-01"), n("b", "UND-2/CTH/2026", "Perubahan Jadwal Rapat Tarif Pupuk Contoh", "2026-12-03"),
      n("c", "UND-3/CTH/2026", "Undangan Rapat Kakao Olahan Contoh", "2026-12-04"), n("d", "UND-4/CTH/2026", "Penundaan Rapat Lain", "2026-12-05", ["UND-3/CTH/2026"]),
      n("e", "ND-5/CTH/2026", "Hasil Rapat Contoh", "2026-12-06"), n("f", "ND-5/CTH/2026 (Revs)", "Hasil Rapat Contoh", "2026-12-07"),
    ]);
    expect(Object.fromEntries(h)).toEqual({ a: { oleh: "b", pasti: false }, c: { oleh: "d", pasti: true }, e: { oleh: "f", pasti: true } });
  });
  it("undangan tentang hal lain, atau yang lebih baru, tidak ikut ditandai", () => {
    expect(yangDiganti([n("a", "UND-1/CTH/2026", "Undangan Rapat Kakao Olahan Contoh", "2026-12-01"), n("b", "UND-2/CTH/2026", "Perubahan Jadwal Rapat Tarif Pupuk", "2026-12-03"), n("c", "UND-3/CTH/2026", "Undangan Rapat Tarif Pupuk", "2026-12-09")]).size).toBe(0);
  });
});

describe("isi surat", () => {
  const SURAT = `NOTA DINAS
Nomor    : ND-50/CTH.5/2026
Sifat    : Segera
Hal      : Hasil Rapat Pupuk Contoh

Sehubungan dengan undangan nomor UND-101/CTH.5/2026 tanggal 1 Desember 2026 dan surat S-7/CTH/2026, disampaikan hal-hal sebagai berikut:
1. Rapat dibuka oleh pimpinan rapat contoh pada pukul sembilan pagi.
2. Direktorat Contoh Satu akan menyampaikan data komposisi pupuk contoh paling
   lambat tanggal 30 Desember 2026.
3. Balai Contoh diminta untuk melakukan pengujian ulang atas barang contoh.
4. Suhu simpan perlu dijaga.
Mohon Saudara dapat menyampaikan masukan tertulis sebelum tanggal 5 Januari 2027.`;
  it("mengusulkan rujukan dan tindak lanjut beserta pelaku dan tenggatnya", () => {
    const h = bacaIsiNaskah(SURAT);
    expect(h).toMatchObject({ tertutup: false, nomor: "ND-50/CTH.5/2026", rujukan: ["UND-101/CTH.5/2026", "S-7/CTH/2026"] });
    expect(h.tindak).toEqual([
      { pelaku: "Direktorat Contoh Satu", tenggat: "2026-12-30", isi: "Menyampaikan data komposisi pupuk contoh paling lambat tanggal 30 Desember 2026" },
      { pelaku: "Balai Contoh", tenggat: null, isi: "Melakukan pengujian ulang atas barang contoh" },
      { pelaku: null, tenggat: "2027-01-05", isi: "Menyampaikan masukan tertulis sebelum tanggal 5 Januari 2027" },
    ]);
  });
  it("surat rahasia atau terbatas tidak dibaca sama sekali", () => {
    for (const s of ["Sifat : Sangat Rahasia", "Sifat: Segera/Terbatas", "RAHASIA", "Sifat : Rahasia"]) {
      const t = SURAT.replace("Sifat    : Segera", s);
      expect(naskahTertutup(t), s).toBe(true);
      expect(bacaIsiNaskah(t)).toEqual({ tertutup: true, nomor: null, rujukan: [], tindak: [] });
    }
    expect(naskahTertutup(SURAT.replace("dibuka oleh", "membahas data terbatas dan rahasia dagang"))).toBe(false);
  });
});
