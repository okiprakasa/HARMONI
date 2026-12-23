-- AlterTable
ALTER TABLE "otp" ADD COLUMN     "peminta" TEXT;

-- AlterTable
ALTER TABLE "permohonan" ADD COLUMN     "nomor_pksi_asal" TEXT,
ADD COLUMN     "tanggal_hardcopy" DATE;

-- AlterTable
ALTER TABLE "faq" ADD COLUMN     "alasan_kembali" TEXT;

-- CreateTable
CREATE TABLE "tahun_libur" (
    "tahun" INTEGER NOT NULL,
    "dicatat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tahun_libur_pkey" PRIMARY KEY ("tahun")
);

-- CreateIndex
CREATE INDEX "permohonan_importir_id_idx" ON "permohonan"("importir_id");

-- CreateIndex
CREATE INDEX "permohonan_asal_id_idx" ON "permohonan"("asal_id");

-- CreateIndex
CREATE INDEX "permohonan_nomor_pksi_idx" ON "permohonan"("nomor_pksi");

-- CreateIndex
CREATE INDEX "permohonan_tanggal_diterima_idx" ON "permohonan"("tanggal_diterima" DESC);

-- CreateIndex
CREATE INDEX "tiket_permohonan_id_idx" ON "tiket"("permohonan_id");

-- CreateIndex
CREATE INDEX "notifikasi_permohonan_id_dibuat_pada_idx" ON "notifikasi"("permohonan_id", "dibuat_pada");


CREATE INDEX "dokumen_menunggu_pindai" ON "dokumen" ("diunggah_pada") WHERE "status_pindai" = 'menunggu';
UPDATE "permohonan" p SET "nomor_pksi_asal" = a."nomor_pksi" FROM "permohonan" a WHERE a."id" = p."asal_id";
