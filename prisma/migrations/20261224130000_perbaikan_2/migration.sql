-- AlterTable
ALTER TABLE "kajian" ADD COLUMN     "pengganti_id" UUID;

-- AddForeignKey
ALTER TABLE "kajian" ADD CONSTRAINT "kajian_pengganti_id_fkey" FOREIGN KEY ("pengganti_id") REFERENCES "permohonan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "kajian_pengganti_id_idx" ON "kajian"("pengganti_id");
CREATE INDEX "permohonan_nomor_pksi_asal_idx" ON "permohonan"("nomor_pksi_asal");

-- Nomor PKSI yang sama harus selalu bertaut, walau dulu ditulis dengan huruf kecil atau spasi berlebih.
UPDATE "permohonan" SET "nomor_pksi" = upper(btrim(regexp_replace("nomor_pksi", '\s+', ' ', 'g'))) WHERE "nomor_pksi" IS NOT NULL;
UPDATE "permohonan" SET "nomor_pksi_asal" = upper(btrim(regexp_replace("nomor_pksi_asal", '\s+', ' ', 'g'))) WHERE "nomor_pksi_asal" IS NOT NULL;
UPDATE "kajian" SET "nomor_pksi" = upper(btrim(regexp_replace("nomor_pksi", '\s+', ' ', 'g'))) WHERE "nomor_pksi" IS NOT NULL;

-- Pencarian pustaka memakai kolom yang sudah disusun, bukan menyusun ulang naskah setiap lembar saat mencari.
ALTER TABLE "kajian" ADD COLUMN "teks_vektor" tsvector GENERATED ALWAYS AS (to_tsvector('indonesian', "teks_cari")) STORED;
CREATE INDEX "kajian_vektor" ON "kajian" USING gin ("teks_vektor");
DROP INDEX "kajian_teks";

ALTER TABLE "dokumen" ADD COLUMN "percobaan_baca" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "percobaan_pindai" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "dibuka_pada" TIMESTAMPTZ;
-- PKSI dan surat penolakan dipisahkan. Hanya berkas keputusan yang sesuai statusnya yang tetap terlihat pihak luar.
UPDATE "dokumen" d SET "jenis" = 'surat_penolakan' FROM "permohonan" b WHERE b."id" = d."permohonan_id" AND d."jenis" = 'pksi' AND b."status" = 'ditolak';
UPDATE "dokumen" d SET "dibuka_pada" = d."diunggah_pada" FROM "permohonan" b WHERE b."id" = d."permohonan_id"
  AND ((d."jenis" = 'pksi' AND b."status" = 'terbit') OR (d."jenis" = 'surat_penolakan' AND b."status" = 'ditolak'));
