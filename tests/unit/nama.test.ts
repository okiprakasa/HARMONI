import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import manifest from "@/app/manifest";

// Berkas baru yang belum tercatat di Git ikut diperiksa, supaya salahnya ketahuan sebelum dikirim.
// Huruf kecil hanya untuk nama teknis (paket, basis data, cookie, perintah server), karena sebagian memang mewajibkannya.
const SALAH = /\bHarmoni\b|filename="[^"]*harmoni/;

it("nama aplikasi yang terlihat selalu ditulis HARMONI", () => {
  const berkas = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z", "--", "app", "komponen", "lib", "public", "docs", "prisma", "scripts", "server", "petunjuk", "README.md", ".github"], { encoding: "utf8" })
    .split("\0").filter((b) => /\.(tsx?|mjs|js|html|md|svg|sql|sh|ya?ml|prisma)$|^server\/harmoni$/.test(b) && existsSync(b));
  expect(berkas.length).toBeGreaterThan(50);
  const salah = berkas.flatMap((b) => readFileSync(b, "utf8").split("\n").flatMap((teks, i) => (SALAH.test(teks) ? [`${b}:${i + 1}`] : [])));
  expect(salah).toEqual([]);
  expect([manifest().name, manifest().short_name]).toEqual(["HARMONI", "HARMONI"]);
});
