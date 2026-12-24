import { describe, expect, it } from "vitest";
// @ts-expect-error skrip tanpa berkas tipe
import { masalahBerkas, masalahIsi, ringkasGalat } from "@/scripts/periksa-kirim.mjs";

const isi = (teks: string) => masalahIsi([{ berkas: "a.ts", teks }]) as string[];

describe("penyaring sebelum mengunggah", () => {
  it("menahan berkas yang tidak boleh keluar dari komputer", () => {
    for (const b of ["Acuan/contoh.txt", "CLAUDE.md", "SPESIFIKASI-HARMONI.md", ".claude/rules/layar.md", ".env", ".env.server", "docs/nota.pdf", "data.xlsx", "penyimpanan/ab/c"]) expect(masalahBerkas([b]), b).toHaveLength(1);
  });
  it("meloloskan kode, dokumen umum, dan contoh isian", () => {
    expect(masalahBerkas(["lib/status.ts", ".env.example", "docs/SISTEM.md", "docs/arsitektur.pptx", ".github/workflows/ci.yml"])).toEqual([]);
  });
  // Contohnya dirangkai saat uji berjalan, supaya berkas ini sendiri lolos penyaringnya.
  it("mengenali nomor identitas, email dinas, dan kunci tanpa menampilkan nilainya", () => {
    const nomor = `${["98", "765", "432", "1-098"].join(".")}.765`;
    expect(isi(`npwp: "${nomor}"`)).toEqual(["a.ts: mirip NPWP atau NIK"]);
    expect(isi(`nik ${"9876".repeat(4)}`)).toEqual(["a.ts: mirip NPWP atau NIK"]);
    expect(isi(["nama", "instansi.go.id"].join("@"))).toEqual(["a.ts: alamat email dinas"]);
    expect(isi(`ghp_${"a1".repeat(18)}`)).toEqual(["a.ts: kunci rahasia"]);
  });
  it("membiarkan data fiktif", () => {
    for (const t of ["01.234.567.8-901.000", "012345678901000", "0000000000000000", "tu@contoh.go.id", "ID Nadine 90001234"]) expect(isi(t), t).toEqual([]);
  });
  it("mengambil bagian gagalnya saja", () => {
    const log = [...Array.from({ length: 200 }, (_, i) => `  ✓ uji ${i}`), "  1) [komputer] alur.spec.ts:10", "    Error: tombol tidak ada", ...Array.from({ length: 100 }, () => "baris")].join("\n");
    const r = ringkasGalat(log) as string;
    expect(r.split("\n")).toHaveLength(45);
    expect(r.startsWith("  1) [komputer]")).toBe(true);
  });
});
