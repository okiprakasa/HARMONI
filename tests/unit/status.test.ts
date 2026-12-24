import { describe, expect, it } from "vitest";
import { perluIsian, statusLanjutan, type Status } from "@/lib/status";

describe("penolakan langsung", () => {
  const bisa = (dari: Status, lab = false) => statusLanjutan(dari, lab).includes("ditolak");
  it("bisa dicatat selama penelitian, reviu, menunggu data, dan persetujuan", () => {
    for (const s of ["diterima_pelaksana", "pemeriksaan_awal", "hasil_lab", "penyusunan_kajian", "reviu", "permintaan_data", "persetujuan_direktur"] as const) expect(bisa(s), s).toBe(true);
  });
  it("tidak ditawarkan sebelum sampai ke pelaksana, saat uji lab berjalan, atau setelah selesai", () => {
    for (const s of ["terdaftar", "dalam_disposisi", "uji_lab", "terbit", "ditolak"] as const) expect(bisa(s), s).toBe(false);
  });
  it("tidak pernah menjadi tombol utama, dan selalu meminta isian", () => {
    for (const s of ["diterima_pelaksana", "pemeriksaan_awal", "hasil_lab", "penyusunan_kajian", "reviu", "permintaan_data", "persetujuan_direktur"] as const) {
      expect(statusLanjutan(s, false)[0]).not.toBe("ditolak");
      expect(perluIsian("ditolak", s)).toBe(true);
    }
  });
});
