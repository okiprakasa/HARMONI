/** Ikon garis buatan sendiri, satu kotak 24 titik, tanpa pustaka luar. Selalu hiasan: teksnya tetap ada di sebelahnya. */
const GAMBAR = {
  berkas: <><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h3l2 2.5h6A2.5 2.5 0 0 1 20 10v6.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z" /><path d="M8 13h8" /></>,
  cari: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
  pustaka: <><path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5z" /><path d="M12 6.5v13" /></>,
  tanya: <><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4V16A2.5 2.5 0 0 1 4 13.5z" /><path d="M8.5 8.5h7M8.5 11.5h4" /></>,
  dasbor: <><path d="M4 20h16" /><path d="M6.5 20v-6M12 20V5M17.5 20v-9" /></>,
  daftar: <><path d="M13 4H7.5A1.5 1.5 0 0 0 6 5.5v13A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5V9z" /><path d="M13 4v5h5M12 12v5M9.5 14.5h5" /></>,
  importir: <><path d="M4 20V8l8-4 8 4v12" /><path d="M8 20v-7h8v7M8 16.5h8" /></>,
  akun: <><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20c.8-3.8 3.7-5.5 7.5-5.5s6.7 1.7 7.5 5.5" /></>,
  bantuan: <><circle cx="12" cy="12" r="8.5" /><path d="M9.7 9.7a2.4 2.4 0 1 1 3.5 2.2c-.8.4-1.2.9-1.2 1.8" /><path d="M12 16.6v.1" /></>,
  atur: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  riwayat: <><path d="M4 12a8 8 0 1 0 2.5-5.8" /><path d="M4 4.5V8h3.5M12 8v4.5l3 1.8" /></>,
  lacak: <><path d="M12 21s6.5-5.7 6.5-11a6.5 6.5 0 0 0-13 0c0 5.3 6.5 11 6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
  masuk: <><path d="M13 4h4.5A1.5 1.5 0 0 1 19 5.5v13a1.5 1.5 0 0 1-1.5 1.5H13" /><path d="M4 12h10M10.5 8.5 14 12l-3.5 3.5" /></>,
  hp: <><rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M11 18h2" /></>,
  kembali: <path d="M14.5 5.5 8 12l6.5 6.5" />,
  teliti: <><path d="M12.5 4H7.5A1.5 1.5 0 0 0 6 5.5v13A1.5 1.5 0 0 0 7.5 20H11" /><path d="M9 8h4M9 11.5h2" /><circle cx="15.5" cy="14.5" r="3.5" /><path d="m18 17 2.5 2.5" /></>,
  lab: <><path d="M9.5 4h5M10.5 4v5.5L5.7 17.5A1.7 1.7 0 0 0 7.2 20h9.6a1.7 1.7 0 0 0 1.5-2.5L13.5 9.5V4" /><path d="M8 15h8" /></>,
  surat: <><rect x="4" y="6" width="16" height="12" rx="2" /><path d="m4.5 7.5 7.5 6 7.5-6" /></>,
  setuju: <><path d="M5 20h14" /><path d="M8 20v-3h8v3M10 17c.5-3-1.5-4-1.5-7a3.5 3.5 0 0 1 7 0c0 3-2 4-1.5 7" /></>,
  selesai: <><circle cx="12" cy="12" r="8.5" /><path d="m8.5 12.3 2.5 2.5 4.8-5.3" /></>,
  jeda: <path d="M9.5 7v10M14.5 7v10" />,
  pilih: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="m8.5 12.3 2.5 2.5 4.8-5.3" /></>,
  orang: <><circle cx="9" cy="9" r="3.3" /><path d="M3.5 19c.5-3.2 2.5-4.8 5.5-4.8s5 1.6 5.5 4.8M15.5 6.2a3 3 0 0 1 0 5.7M17 14.5c2 .5 3.2 2 3.5 4.5" /></>,
  isi: <><path d="M12 15V4M8.5 7.5 12 4l3.5 3.5" /><path d="M5 14v3.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V14" /></>,
  jam: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  tutup: <path d="m7 7 10 10M17 7 7 17" />,
} as const;
export type NamaIkon = keyof typeof GAMBAR;
export const Ikon = ({ nama, ukuran = 24 }: { nama: NamaIkon; ukuran?: number }) => (
  <svg className="ikon" width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{GAMBAR[nama]}</svg>
);

/** Lambang sementara HARMONI, sama dengan ikon aplikasi di HP. Bukan logo instansi. */
export const Lambang = ({ ukuran = 30 }: { ukuran?: number }) => (
  <svg className="lambang" width={ukuran} height={ukuran} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <rect width="100" height="100" rx="24" fill="#fff" />
    <path d="M30 24v52M70 24v52M30 50h40" stroke="#14294b" strokeWidth="10" strokeLinecap="round" fill="none" />
    <circle className="titik-emas" cx="70" cy="76" r="13" fill="#b5851f" stroke="#fff" strokeWidth="5" />
  </svg>
);
