import { expect, it } from "vitest";
import { gmailUji, pilihanSmtp } from "@/lib/email";
const env = { MODE_PROTOTIPE: "ya", KODE_UJI_GMAIL: "Uji@surat.contoh ", KODE_UJI_SANDI: "abcd efgh" };
it("hanya kode akun contoh yang disalin ke Gmail", () => {
  for (const a of ["kasi1@contoh.go.id", "importir1@perusahaan.contoh", "uji@surat.contoh"]) expect(gmailUji(a, env), a).toEqual({ user: "uji@surat.contoh", pass: "abcdefgh" });
  for (const a of ["orang@example.com", "orang@contoh.go.id.example.com", "orang@bukancontoh.example", "orang@bukan-contoh"]) expect(gmailUji(a, env), a).toBeNull();
});
it("tidak pernah menyalin di server resmi atau bila isiannya kosong", () => {
  expect(gmailUji("kasi1@contoh.go.id", { ...env, MODE_PROTOTIPE: "" })).toBeNull();
  expect(gmailUji("kasi1@contoh.go.id", { ...env, KODE_UJI_SANDI: "" })).toBeNull();
});
it("mewajibkan sambungan terenkripsi bila memakai akun email", () => {
  expect(pilihanSmtp({ SMTP_HOST: "surat.contoh", SMTP_PORT: "587", SMTP_USER: "uji", SMTP_PASS: "x" }).requireTLS).toBe(true);
  // Kotak email uji di komputer sendiri tidak memakai akun.
  expect(pilihanSmtp({ SMTP_HOST: "localhost", SMTP_PORT: "1025", SMTP_USER: "" })).toMatchObject({ requireTLS: false, auth: undefined });
});
