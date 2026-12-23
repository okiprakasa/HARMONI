/** Pengaturan server yang keliru dihentikan sebelum aplikasi menerima data, bukan setelahnya. Prototipe tidak diperiksa. */
export function masalahServer(env: Record<string, string | undefined>): string[] {
  if (env.MODE_PROTOTIPE) return [];
  const m: string[] = [], isi = (n: string) => env[n]?.trim() ?? "";
  if (!isi("APP_URL").startsWith("https://")) m.push("APP_URL harus alamat https resmi.");
  if (isi("KUNCI_RAHASIA").length < 32) m.push("KUNCI_RAHASIA belum diisi.");
  if (!isi("SMTP_HOST") || ["localhost", "127.0.0.1", "mailpit"].includes(isi("SMTP_HOST"))) m.push("SMTP_HOST masih kosong atau memakai kotak email uji.");
  if (!isi("EMAIL_PENGIRIM") || /contoh\.go\.id/.test(isi("EMAIL_PENGIRIM"))) m.push("EMAIL_PENGIRIM masih alamat contoh.");
  if (!isi("VAPID_PUBLIC_KEY") || !isi("VAPID_PRIVATE_KEY")) m.push("Kunci notifikasi (VAPID) belum diisi.");
  if (!isi("CLAMAV_HOST")) m.push("CLAMAV_HOST belum diisi, sehingga berkas tidak bisa dipindai.");
  if (/:\/\/harmoni:harmoni@/.test(isi("DATABASE_URL"))) m.push("Sandi basis data masih sandi contoh.");
  return m;
}
