import { describe, expect, it } from "vitest";
import { alamatTotp, cocokTotp, dariBase32, keBase32, kodeTotp, langkahPada, rahasiaBaru } from "@/lib/totp";

// Kunci dan hasil dari RFC 6238 Lampiran B, enam angka terakhir.
const KUNCI = keBase32(Buffer.from("12345678901234567890"));
describe("kode authenticator", () => {
  it.each([[59, "287082"], [1111111109, "081804"], [1111111111, "050471"], [1234567890, "005924"], [2000000000, "279037"], [20000000000, "353130"]])("detik %i sesuai RFC 6238", (detik, kode) => {
    expect(kodeTotp(KUNCI, langkahPada(detik * 1000))).toBe(kode);
  });
  it("base32 bolak-balik", () => {
    expect(KUNCI).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    const r = rahasiaBaru();
    expect(r).toMatch(/^[A-Z2-7]{32}$/);
    expect(keBase32(dariBase32(r))).toBe(r);
  });
  it("jam boleh meleset satu langkah, tidak lebih", () => {
    const ms = 1_800_000_000_000, l = langkahPada(ms);
    for (const geser of [-1, 0, 1]) expect(cocokTotp(KUNCI, kodeTotp(KUNCI, l + geser), ms)).toBe(l + geser);
    for (const geser of [-3, -2, 2, 3]) expect(cocokTotp(KUNCI, kodeTotp(KUNCI, l + geser), ms)).toBeNull();
  });
  it("alamat untuk aplikasi memuat nama dan kuncinya", () => {
    const u = new URL(alamatTotp(KUNCI, "a@contoh.go.id"));
    expect([decodeURIComponent(u.pathname), u.searchParams.get("secret"), u.searchParams.get("issuer")]).toEqual(["/HARMONI:a@contoh.go.id", KUNCI, "HARMONI"]);
  });
});
