-- CreateEnum
CREATE TYPE "StatusPengajuan" AS ENUM ('menunggu', 'disetujui', 'ditolak');

-- AlterEnum
ALTER TYPE "Peran" ADD VALUE 'importir';

-- AlterTable
ALTER TABLE "pengguna" ADD COLUMN     "perusahaan_id" UUID;

-- AlterTable
ALTER TABLE "otp" ADD COLUMN     "guna" TEXT NOT NULL DEFAULT 'masuk';

-- AlterTable
ALTER TABLE "importir" ADD COLUMN     "perusahaan_id" UUID;

-- CreateTable
CREATE TABLE "perusahaan" (
    "id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "nomor_identitas" TEXT NOT NULL,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "perusahaan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pengajuan_akun" (
    "id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "perusahaan" TEXT NOT NULL,
    "nomor_identitas" TEXT NOT NULL,
    "status" "StatusPengajuan" NOT NULL DEFAULT 'menunggu',
    "alasan" TEXT,
    "diputus_oleh" UUID,
    "diputus_pada" TIMESTAMPTZ,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pengajuan_akun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "telegram" (
    "pengguna_id" UUID NOT NULL,
    "kode_hash" TEXT,
    "kode_sampai" TIMESTAMPTZ,
    "chat_hash" TEXT,
    "chat_id" TEXT,

    CONSTRAINT "telegram_pkey" PRIMARY KEY ("pengguna_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "perusahaan_nomor_identitas_key" ON "perusahaan"("nomor_identitas");

-- CreateIndex
CREATE INDEX "pengajuan_akun_status_idx" ON "pengajuan_akun"("status");

-- CreateIndex
CREATE UNIQUE INDEX "telegram_kode_hash_key" ON "telegram"("kode_hash");

-- CreateIndex
CREATE UNIQUE INDEX "telegram_chat_hash_key" ON "telegram"("chat_hash");

-- CreateIndex
CREATE INDEX "importir_perusahaan_id_idx" ON "importir"("perusahaan_id");

-- AddForeignKey
ALTER TABLE "pengguna" ADD CONSTRAINT "pengguna_perusahaan_id_fkey" FOREIGN KEY ("perusahaan_id") REFERENCES "perusahaan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "importir" ADD CONSTRAINT "importir_perusahaan_id_fkey" FOREIGN KEY ("perusahaan_id") REFERENCES "perusahaan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "telegram" ADD CONSTRAINT "telegram_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Akun importir selalu milik satu perusahaan, supaya saringan datanya tidak pernah kosong.
ALTER TABLE "pengguna" ADD CONSTRAINT "importir_punya_perusahaan" CHECK ("peran"::text <> 'importir' OR "perusahaan_id" IS NOT NULL);
-- Satu email hanya boleh punya satu pengajuan yang menunggu.
CREATE UNIQUE INDEX "pengajuan_akun_menunggu" ON "pengajuan_akun" ("email") WHERE "status" = 'menunggu';
