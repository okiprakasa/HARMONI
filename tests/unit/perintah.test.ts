import { expect, it } from "vitest";
// @ts-expect-error skrip tanpa berkas tipe
import { perintah } from "@/scripts/perintah.mjs";

it("npm dan npx lewat shell hanya di Windows", () => {
  expect(perintah("npx", ["tsc", "-g", "halaman kasi"], { env: {} }, "darwin")).toEqual(["npx", ["tsc", "-g", "halaman kasi"], { env: {} }]);
  expect(perintah("npx", ["playwright", "--shard=1/3", "-g", "halaman kasi"], { env: {} }, "win32")).toEqual(['npx playwright --shard=1/3 -g "halaman kasi"', [], { env: {}, shell: true }]);
  expect(perintah("git", ["status"], {}, "win32")).toEqual(["git", ["status"], {}]);
});
