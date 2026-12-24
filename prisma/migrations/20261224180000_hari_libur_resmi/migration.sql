-- Hari libur nasional dan cuti bersama menurut SKB 3 Menteri, disalin dari situs Sekretariat Negara (setneg.go.id).
-- 2026: SKB Nomor 1497 Tahun 2025, Nomor 2 Tahun 2025, dan Nomor 5 Tahun 2025. 2027: SKB Nomor 1205 Tahun 2026, Nomor 3 Tahun 2026, dan Nomor 2 Tahun 2026.
-- Tanggal yang sudah diisi admin tidak ditimpa. Tahunnya tetap menunggu dinyatakan lengkap oleh admin.
INSERT INTO "hari_libur" ("tanggal", "keterangan", "jenis") VALUES
  ('2026-01-01', 'Tahun Baru 2026', 'nasional'),
  ('2026-01-16', 'Isra Mikraj', 'nasional'),
  ('2026-02-16', 'Cuti bersama Tahun Baru Imlek', 'cuti_bersama'),
  ('2026-02-17', 'Tahun Baru Imlek 2577', 'nasional'),
  ('2026-03-18', 'Cuti bersama Hari Suci Nyepi', 'cuti_bersama'),
  ('2026-03-19', 'Hari Suci Nyepi', 'nasional'),
  ('2026-03-20', 'Cuti bersama Idulfitri', 'cuti_bersama'),
  ('2026-03-21', 'Idulfitri 1447 H', 'nasional'),
  ('2026-03-22', 'Idulfitri 1447 H', 'nasional'),
  ('2026-03-23', 'Cuti bersama Idulfitri', 'cuti_bersama'),
  ('2026-03-24', 'Cuti bersama Idulfitri', 'cuti_bersama'),
  ('2026-04-03', 'Wafat Yesus Kristus', 'nasional'),
  ('2026-04-05', 'Kebangkitan Yesus Kristus', 'nasional'),
  ('2026-05-01', 'Hari Buruh Internasional', 'nasional'),
  ('2026-05-14', 'Kenaikan Yesus Kristus', 'nasional'),
  ('2026-05-15', 'Cuti bersama Kenaikan Yesus Kristus', 'cuti_bersama'),
  ('2026-05-27', 'Iduladha 1447 H', 'nasional'),
  ('2026-05-28', 'Cuti bersama Iduladha', 'cuti_bersama'),
  ('2026-05-31', 'Hari Raya Waisak 2570', 'nasional'),
  ('2026-06-01', 'Hari Lahir Pancasila', 'nasional'),
  ('2026-06-16', 'Tahun Baru Islam 1448 H', 'nasional'),
  ('2026-08-17', 'Hari Kemerdekaan', 'nasional'),
  ('2026-08-25', 'Maulid Nabi', 'nasional'),
  ('2026-12-24', 'Cuti bersama Natal', 'cuti_bersama'),
  ('2026-12-25', 'Hari Natal', 'nasional'),
  ('2027-01-01', 'Tahun Baru 2027', 'nasional'),
  ('2027-01-05', 'Isra Mikraj', 'nasional'),
  ('2027-02-05', 'Cuti bersama Tahun Baru Imlek', 'cuti_bersama'),
  ('2027-02-06', 'Tahun Baru Imlek 2578', 'nasional'),
  ('2027-03-08', 'Hari Suci Nyepi', 'nasional'),
  ('2027-03-09', 'Cuti bersama Idulfitri', 'cuti_bersama'),
  ('2027-03-10', 'Idulfitri 1448 H', 'nasional'),
  ('2027-03-11', 'Idulfitri 1448 H', 'nasional'),
  ('2027-03-12', 'Cuti bersama Idulfitri', 'cuti_bersama'),
  ('2027-03-15', 'Cuti bersama Idulfitri', 'cuti_bersama'),
  ('2027-03-25', 'Cuti bersama Wafat Yesus Kristus', 'cuti_bersama'),
  ('2027-03-26', 'Wafat Yesus Kristus', 'nasional'),
  ('2027-03-28', 'Kebangkitan Yesus Kristus', 'nasional'),
  ('2027-05-01', 'Hari Buruh Internasional', 'nasional'),
  ('2027-05-06', 'Kenaikan Yesus Kristus', 'nasional'),
  ('2027-05-17', 'Iduladha 1448 H', 'nasional'),
  ('2027-05-18', 'Cuti bersama Iduladha', 'cuti_bersama'),
  ('2027-05-19', 'Cuti bersama Waisak', 'cuti_bersama'),
  ('2027-05-20', 'Hari Raya Waisak 2571', 'nasional'),
  ('2027-06-01', 'Hari Lahir Pancasila', 'nasional'),
  ('2027-06-06', 'Tahun Baru Islam 1449 H', 'nasional'),
  ('2027-08-15', 'Maulid Nabi', 'nasional'),
  ('2027-08-17', 'Hari Kemerdekaan', 'nasional'),
  ('2027-12-24', 'Cuti bersama Natal', 'cuti_bersama'),
  ('2027-12-25', 'Hari Natal', 'nasional'),
  ('2027-12-26', 'Isra Mikraj', 'nasional')
ON CONFLICT ("tanggal") DO NOTHING;

-- Batas 14 hari kerja yang masih berjalan dihitung ulang dengan daftar libur yang baru. Batas keputusan 30 hari kerja selalu dihitung saat ditampilkan.
UPDATE "permintaan_data" d SET "batas" = (
  SELECT x.t FROM (
    SELECT s::date AS t, row_number() OVER (ORDER BY s) AS n FROM generate_series(d."tanggal" + 1, d."tanggal" + 400, interval '1 day') s
    WHERE extract(isodow FROM s) < 6 AND NOT EXISTS (SELECT 1 FROM "hari_libur" h WHERE h."tanggal" = s::date)
  ) x WHERE x.n = (b."aturan_jam"->>'batas_data')::int)
FROM "permohonan" b
WHERE b."id" = d."permohonan_id" AND d."tanggal_lengkap" IS NULL AND d."dibatalkan_pada" IS NULL AND b."dibatalkan_pada" IS NULL AND b."tanggal_pksi" IS NULL AND b."tanggal_tolak" IS NULL
  AND (b."aturan_jam"->>'batas_data')::int BETWEEN 1 AND 200;

-- Target jawaban tiket yang jatuh pada hari libur pindah ke hari kerja berikutnya.
UPDATE "tiket" t SET "batas" = (
  SELECT min(s)::date FROM generate_series(t."batas", t."batas" + 30, interval '1 day') s
  WHERE extract(isodow FROM s) < 6 AND NOT EXISTS (SELECT 1 FROM "hari_libur" h WHERE h."tanggal" = s::date))
WHERE t."status" = 'menunggu' AND t."dijawab_pada" IS NULL AND t."naik_pada" IS NULL AND EXISTS (SELECT 1 FROM "hari_libur" h WHERE h."tanggal" = t."batas");

INSERT INTO "log_audit" ("id", "pelaku", "tindakan", "objek", "sesudah")
VALUES (gen_random_uuid(), 'Sistem', 'Menambah hari libur', 'hari_libur', '{"sumber": "SKB 3 Menteri 2026 dan 2027 dari setneg.go.id"}');
