-- AlterTable
ALTER TABLE "kajian" ADD COLUMN     "pengganti_id" UUID;

-- AddForeignKey
ALTER TABLE "kajian" ADD CONSTRAINT "kajian_pengganti_id_fkey" FOREIGN KEY ("pengganti_id") REFERENCES "permohonan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "kajian_pengganti_id_idx" ON "kajian"("pengganti_id");
CREATE INDEX "permohonan_nomor_pksi_asal_idx" ON "permohonan"("nomor_pksi_asal");

-- Nomor PKSI yang sama harus selalu bertaut, walau dulu ditulis dengan huruf kecil atau spasi berlebih.
UPDATE "permohonan" SET "nomor_pksi" = upper(btrim(regexp_replace("nomor_pksi", '\s+', ' ', 'g'))) WHERE "nomor_pksi" IS NOT NULL;
UPDATE "permohonan" SET "nomor_pksi_asal" = upper(btrim(regexp_replace("nomor_pksi_asal", '\s+', ' ', 'g'))) WHERE "nomor_pksi_asal" IS NOT NULL;
-- Bila dua lembar aktif ternyata bernomor sama, hanya satu yang dirapikan. Yang lain dibiarkan apa adanya supaya analis bisa menggabungkannya.
UPDATE "kajian" SET "nomor_pksi" = upper(btrim(regexp_replace("nomor_pksi", '\s+', ' ', 'g'))) WHERE "nomor_pksi" IS NOT NULL AND ("dibatalkan_pada" IS NOT NULL OR "id" IN (
  SELECT DISTINCT ON (n) "id" FROM (SELECT "id", "nomor_pksi", "dibuat_pada", upper(btrim(regexp_replace("nomor_pksi", '\s+', ' ', 'g'))) AS n FROM "kajian" WHERE "nomor_pksi" IS NOT NULL AND "dibatalkan_pada" IS NULL) x
  ORDER BY n, ("nomor_pksi" = n) DESC, "dibuat_pada"));
-- Peninjauan dan penggantian yang sudah terjadi sebelum pembaruan ini ikut ditautkan.
UPDATE "permohonan" t SET "asal_id" = a."id" FROM "permohonan" a WHERE t."asal_id" IS NULL AND t."dibatalkan_pada" IS NULL AND t."jenis" = 'peninjauan'
  AND a."nomor_pksi" = t."nomor_pksi_asal" AND a."status" = 'terbit' AND a."dibatalkan_pada" IS NULL AND a."id" <> t."id";
UPDATE "kajian" k SET "pengganti_id" = (SELECT t."id" FROM "permohonan" t WHERE t."nomor_pksi_asal" = k."nomor_pksi" AND t."jenis" = 'peninjauan' AND t."status" = 'terbit' AND t."dibatalkan_pada" IS NULL ORDER BY t."tanggal_pksi" DESC LIMIT 1)
  WHERE k."permohonan_id" IS NULL AND k."nomor_pksi" IS NOT NULL;

-- Pencarian pustaka memakai kolom yang sudah disusun, bukan menyusun ulang naskah setiap lembar saat mencari.
ALTER TABLE "kajian" ADD COLUMN "teks_vektor" tsvector GENERATED ALWAYS AS (to_tsvector('indonesian', "teks_cari")) STORED;
CREATE INDEX "kajian_vektor" ON "kajian" USING gin ("teks_vektor");
DROP INDEX "kajian_teks";

ALTER TABLE "dokumen" ADD COLUMN "percobaan_baca" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "percobaan_pindai" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "dibuka_pada" TIMESTAMPTZ;
-- PKSI dan surat penolakan dipisahkan. Hanya berkas keputusan yang sesuai statusnya yang tetap terlihat pihak luar.
UPDATE "dokumen" d SET "jenis" = 'surat_penolakan' FROM "permohonan" b WHERE b."id" = d."permohonan_id" AND d."jenis" = 'pksi' AND b."status" = 'ditolak';
UPDATE "dokumen" d SET "dibuka_pada" = d."diunggah_pada" FROM "permohonan" b WHERE b."id" = d."permohonan_id"
  AND ((d."jenis" = 'pksi' AND b."status" = 'terbit') OR (d."jenis" = 'surat_penolakan' AND b."status" = 'ditolak'));
