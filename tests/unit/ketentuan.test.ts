import { describe, expect, it } from "vitest";
import { ringkasan, susunKetentuan, yangTerlihat } from "@/lib/ketentuan";
import type { KolomTampil } from "@/lib/pengaturan";

const mati = { nama: false, pksi: false, pos_tarif: false, analis: false, hitungan: false, dokumen: false, catatan: false };
const kolom: KolomTampil = { ptsp: { ...mati, nama: true, pksi: true }, importir: { ...mati, pos_tarif: true, dokumen: true }, publik: mati };
const naskah = (prototipe: boolean) => JSON.stringify(susunKetentuan({ masuk: { otp_menit: 7, sesi_jam: 9 }, kolom, prototipe }));

describe("ketentuan dan privasi", () => {
  it("menyebut kolom yang memang tampil menurut pengaturan", () => {
    expect(yangTerlihat(kolom, "publik")).toBe("tahap, tanggal, dan keterangannya saja");
    expect(yangTerlihat(kolom, "ptsp")).toBe("tahap, tanggal, keterangan, nama perusahaan dan nama barang, serta nomor dan tanggal PKSI");
    expect(yangTerlihat(kolom, "importir")).toContain("pos tarif hasil penetapan, serta berkas keputusannya (PKSI atau surat penolakan)");
    // Importir selalu bisa membuka unggahannya sendiri, juga bila kolom Dokumen dimatikan.
    const tanpa = susunKetentuan({ masuk: { otp_menit: 7, sesi_jam: 9 }, kolom: { ...kolom, importir: mati }, prototipe: false });
    expect(JSON.stringify(tanpa)).toContain("hanya bisa dibuka oleh pengunggahnya");
    expect(JSON.stringify(tanpa)).not.toContain("berkas keputusannya");
  });
  it("memakai masa berlaku dari pengaturan", () => {
    expect(naskah(false)).toContain("berlaku 7 menit");
    expect(naskah(false)).toContain("berlaku 9 jam");
  });
  it("membedakan masa uji coba dan layanan resmi", () => {
    expect(naskah(true)).toContain("Cloudflare");
    expect(naskah(false)).not.toMatch(/Cloudflare|uji coba/);
  });
  it("mengikuti gaya bahasa layar", () => expect(naskah(true) + ringkasan.join()).not.toMatch(/;|—/));
});
