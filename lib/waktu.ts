// Waktu disimpan dalam UTC dan ditampilkan dalam Asia/Jakarta.
const zona = "Asia/Jakarta";
const fIso = new Intl.DateTimeFormat("en-CA", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit" });
const fPanjang = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" });
const fHari = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const fPendek = new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" });
const fJam = new Intl.DateTimeFormat("id-ID", {
  timeZone: zona, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
});

export const hariIni = (sekarang = new Date()): string => fIso.format(sekarang);
/** Kolom DATE dari basis data menjadi "YYYY-MM-DD". */
export const isi = (d: Date): string => d.toISOString().slice(0, 10);
export const isiAtauNull = (d: Date | null | undefined): string | null => (d ? isi(d) : null);
export const keDate = (t: string): Date => new Date(`${t}T00:00:00Z`);
export const tglPanjang = (t: string): string => fPanjang.format(keDate(t));
export const tglPendek = (t: string): string => fPendek.format(keDate(t));
export const tglHari = (t: string): string => fHari.format(keDate(t));
export const waktuLokal = (d: Date | string): string => fJam.format(new Date(d));
export const tanggalSah = (t: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(`${t}T00:00:00Z`)) && isi(keDate(t)) === t;
