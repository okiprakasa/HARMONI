import { expect, it, vi } from "vitest";
import type { PenggunaSesi } from "@/lib/sesi";

// Admin membuka unduhan untuk PTSP, keadaan yang paling longgar.
vi.mock("@/lib/pengaturan", async (asli) => ({ ...(await asli<object>()), ambilPengaturan: async () => ({ ptsp: { dokumen: true, catatan: true }, importir: { dokumen: true } }) }));
const { dokumenTerlihat } = await import("@/lib/layanan/dokumen");
const orang = (peran: PenggunaSesi["peran"], perusahaan_id: string | null = null): PenggunaSesi => ({ id: "a", nama: "Contoh", email: "a@contoh.go.id", peran, seksi: null, perusahaan_id });

it("berkas dari permohonan yang dibatalkan tertutup untuk pihak luar Klasbar", async () => {
  expect(await dokumenTerlihat(orang("ptsp"))).toMatchObject({ dibatalkan_pada: null, permohonan: { dibatalkan_pada: null } });
  expect(await dokumenTerlihat(orang("importir", "p1"))).toMatchObject({ dibatalkan_pada: null, permohonan: { dibatalkan_pada: null, importir: { perusahaan_id: "p1" } } });
});
it("admin dan importir tanpa perusahaan tidak mendapat dokumen apa pun", async () => {
  expect(await dokumenTerlihat(orang("admin"))).toBeNull();
  await expect(dokumenTerlihat(orang("importir"))).rejects.toThrow("belum terhubung");
});
