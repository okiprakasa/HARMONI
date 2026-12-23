import { describe, expect, it } from "vitest";
import { masalahServer } from "@/lib/periksa-siap";

const baik = { APP_URL: "https://harmoni.contoh", KUNCI_RAHASIA: "x".repeat(44), SMTP_HOST: "email.contoh", EMAIL_PENGIRIM: "HARMONI <harmoni@kantor.contoh>", VAPID_PUBLIC_KEY: "a", VAPID_PRIVATE_KEY: "b", CLAMAV_HOST: "clamav", DATABASE_URL: "postgresql://harmoni_app:acak@db/harmoni" };
describe("pemeriksaan sebelum berjalan di server", () => {
  it("menerima pengaturan yang lengkap", () => expect(masalahServer(baik)).toEqual([]));
  it("tidak memeriksa prototipe", () => expect(masalahServer({ MODE_PROTOTIPE: "ya" })).toEqual([]));
  it("menolak alamat tanpa https, kotak email uji, dan sandi contoh", () => {
    expect(masalahServer({ ...baik, APP_URL: "http://harmoni.contoh" })[0]).toContain("https");
    expect(masalahServer({ ...baik, SMTP_HOST: "mailpit" })[0]).toContain("SMTP_HOST");
    expect(masalahServer({ ...baik, DATABASE_URL: "postgresql://harmoni:harmoni@db/harmoni" })[0]).toContain("Sandi");
    expect(masalahServer({})).toHaveLength(6);
  });
});
