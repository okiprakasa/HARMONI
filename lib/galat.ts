/** Galat yang pesannya aman dan berguna bagi pengguna. */
export class Galat extends Error {
  constructor(pesan: string, readonly kode = 400, readonly kolom?: string) {
    super(pesan);
  }
}

/** Kode galat untuk catatan server. Pesan aslinya bisa memuat alamat email, jadi tidak ikut ditulis. */
export function kodeGalat(e: unknown): string {
  const g = e as { code?: unknown; responseCode?: unknown; statusCode?: unknown; name?: unknown };
  return [g?.name, g?.code, g?.responseCode ?? g?.statusCode].filter((x) => typeof x === "string" || typeof x === "number").join(" ") || "tidak dikenal";
}
