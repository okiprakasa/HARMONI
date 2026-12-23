-- CreateEnum
CREATE TYPE "StatusTiket" AS ENUM ('menunggu', 'dijawab', 'selesai');

-- CreateTable
CREATE TABLE "tiket" (
    "id" UUID NOT NULL,
    "nomor" SERIAL NOT NULL,
    "topik" TEXT NOT NULL,
    "pertanyaan" TEXT NOT NULL,
    "permohonan_id" UUID,
    "pembuat_id" UUID NOT NULL,
    "petugas_id" UUID,
    "status" "StatusTiket" NOT NULL DEFAULT 'menunggu',
    "batas" DATE NOT NULL,
    "naik_pada" TIMESTAMPTZ,
    "dijawab_pada" TIMESTAMPTZ,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tiket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pesan_tiket" (
    "id" UUID NOT NULL,
    "tiket_id" UUID NOT NULL,
    "penulis_id" UUID NOT NULL,
    "jawaban" BOOLEAN NOT NULL,
    "isi" TEXT NOT NULL,
    "faq_id" UUID,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pesan_tiket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "piket" (
    "tanggal" DATE NOT NULL,
    "pengguna_id" UUID NOT NULL,

    CONSTRAINT "piket_pkey" PRIMARY KEY ("tanggal")
);

-- CreateIndex
CREATE UNIQUE INDEX "tiket_nomor_key" ON "tiket"("nomor");

-- CreateIndex
CREATE INDEX "tiket_status_batas_idx" ON "tiket"("status", "batas");

-- CreateIndex
CREATE INDEX "tiket_petugas_id_idx" ON "tiket"("petugas_id");

-- CreateIndex
CREATE UNIQUE INDEX "pesan_tiket_faq_id_key" ON "pesan_tiket"("faq_id");

-- CreateIndex
CREATE INDEX "pesan_tiket_tiket_id_idx" ON "pesan_tiket"("tiket_id");

-- AddForeignKey
ALTER TABLE "tiket" ADD CONSTRAINT "tiket_permohonan_id_fkey" FOREIGN KEY ("permohonan_id") REFERENCES "permohonan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tiket" ADD CONSTRAINT "tiket_pembuat_id_fkey" FOREIGN KEY ("pembuat_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tiket" ADD CONSTRAINT "tiket_petugas_id_fkey" FOREIGN KEY ("petugas_id") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesan_tiket" ADD CONSTRAINT "pesan_tiket_tiket_id_fkey" FOREIGN KEY ("tiket_id") REFERENCES "tiket"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesan_tiket" ADD CONSTRAINT "pesan_tiket_penulis_id_fkey" FOREIGN KEY ("penulis_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pesan_tiket" ADD CONSTRAINT "pesan_tiket_faq_id_fkey" FOREIGN KEY ("faq_id") REFERENCES "faq"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "piket" ADD CONSTRAINT "piket_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Target jawaban pertama. Asumsi spesifikasi bagian 10, bisa diubah admin.
INSERT INTO "pengaturan" ("id", "kunci", "nilai", "berlaku_mulai", "dasar_tertulis") VALUES
(gen_random_uuid(), 'tiket', '{"target_jawab_hari":1}', '2016-12-19', 'Spesifikasi HARMONI bagian 10, asumsi');
