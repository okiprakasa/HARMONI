-- CreateEnum
CREATE TYPE "StatusBaca" AS ENUM ('tidak_perlu', 'menunggu', 'terbaca', 'gagal');

-- CreateEnum
CREATE TYPE "StatusTag" AS ENUM ('usulan', 'disetujui', 'dibuang');

-- DropForeignKey
ALTER TABLE "dokumen" DROP CONSTRAINT "dokumen_permohonan_id_fkey";

-- AlterTable
ALTER TABLE "dokumen" ADD COLUMN     "kajian_id" UUID,
ADD COLUMN     "lewat_ocr" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "status_baca" "StatusBaca" NOT NULL DEFAULT 'tidak_perlu',
ADD COLUMN     "teks" TEXT,
ALTER COLUMN "permohonan_id" DROP NOT NULL;

-- CreateTable
CREATE TABLE "kajian" (
    "id" UUID NOT NULL,
    "permohonan_id" UUID,
    "nama_barang" TEXT NOT NULL,
    "bentuk" TEXT,
    "komposisi" TEXT,
    "fungsi" TEXT,
    "proses" TEXT,
    "kemasan" TEXT,
    "nomor_pksi" TEXT,
    "tanggal_pksi" DATE,
    "pos_tarif" TEXT,
    "kumhs" TEXT,
    "catatan_pos" TEXT,
    "nomor_shpib" TEXT,
    "data_teknis" TEXT,
    "titik_kritis" TEXT,
    "mudah_keliru" TEXT,
    "diganti_pada" DATE,
    "diganti_alasan" TEXT,
    "tinjau_pada" DATE,
    "tinjau_alasan" TEXT,
    "teks_cari" TEXT NOT NULL DEFAULT '',
    "ciri" JSONB NOT NULL DEFAULT '{}',
    "diperiksa_pada" TIMESTAMPTZ,
    "diperiksa_oleh" UUID,
    "dibuat_oleh" UUID,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diubah_pada" TIMESTAMPTZ NOT NULL,
    "dibatalkan_pada" TIMESTAMPTZ,

    CONSTRAINT "kajian_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pos_dipertimbangkan" (
    "id" UUID NOT NULL,
    "kajian_id" UUID NOT NULL,
    "urutan" INTEGER NOT NULL,
    "pos" TEXT NOT NULL,
    "uraian" TEXT,
    "dipilih" BOOLEAN NOT NULL,
    "alasan" TEXT NOT NULL,

    CONSTRAINT "pos_dipertimbangkan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rujukan" (
    "id" UUID NOT NULL,
    "jenis" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "penulis" TEXT NOT NULL,
    "tahun" INTEGER,
    "nomor" TEXT,
    "tautan" TEXT,
    "diakses" DATE,
    "ringkasan" TEXT NOT NULL,
    "pos" TEXT,
    "dibuat_oleh" UUID NOT NULL,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dibatalkan_pada" TIMESTAMPTZ,

    CONSTRAINT "rujukan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catatan_belajar" (
    "id" UUID NOT NULL,
    "kajian_id" UUID,
    "judul" TEXT NOT NULL,
    "isi" TEXT NOT NULL,
    "pos" TEXT,
    "penulis_id" UUID NOT NULL,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dibatalkan_pada" TIMESTAMPTZ,

    CONSTRAINT "catatan_belajar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tag" (
    "id" UUID NOT NULL,
    "kajian_id" UUID NOT NULL,
    "dokumen_id" UUID,
    "jenis" TEXT NOT NULL,
    "nilai" TEXT NOT NULL,
    "kutipan" TEXT,
    "asal" TEXT NOT NULL,
    "status" "StatusTag" NOT NULL DEFAULT 'usulan',
    "diputuskan_oleh" UUID,
    "diputuskan_pada" TIMESTAMPTZ,

    CONSTRAINT "tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "padanan_istilah" (
    "id" UUID NOT NULL,
    "jenis" TEXT NOT NULL,
    "istilah" TEXT NOT NULL,
    "padanan" TEXT[],
    "diubah_pada" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "padanan_istilah_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ringkasan" (
    "id" UUID NOT NULL,
    "kajian_id" UUID NOT NULL,
    "jenis_barang" TEXT NOT NULL,
    "pos" TEXT NOT NULL,
    "alasan" TEXT NOT NULL,
    "status" "StatusFaq" NOT NULL DEFAULT 'menunggu',
    "usulan" JSONB,
    "alasan_kembali" TEXT,
    "diusulkan_oleh" UUID NOT NULL,
    "disetujui_oleh" UUID,
    "disetujui_pada" TIMESTAMPTZ,

    CONSTRAINT "ringkasan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_kajianTorujukan" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_kajianTorujukan_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "kajian_permohonan_id_key" ON "kajian"("permohonan_id");

-- CreateIndex
CREATE INDEX "kajian_pos_tarif_idx" ON "kajian"("pos_tarif");

-- CreateIndex
CREATE INDEX "kajian_nomor_pksi_idx" ON "kajian"("nomor_pksi");

-- CreateIndex
CREATE INDEX "kajian_dibuat_pada_idx" ON "kajian"("dibuat_pada");

-- CreateIndex
CREATE INDEX "pos_dipertimbangkan_kajian_id_idx" ON "pos_dipertimbangkan"("kajian_id");

-- CreateIndex
CREATE INDEX "catatan_belajar_kajian_id_idx" ON "catatan_belajar"("kajian_id");

-- CreateIndex
CREATE INDEX "tag_jenis_nilai_idx" ON "tag"("jenis", "nilai");

-- CreateIndex
CREATE UNIQUE INDEX "tag_kajian_id_jenis_nilai_key" ON "tag"("kajian_id", "jenis", "nilai");

-- CreateIndex
CREATE UNIQUE INDEX "padanan_istilah_istilah_key" ON "padanan_istilah"("istilah");

-- CreateIndex
CREATE UNIQUE INDEX "ringkasan_kajian_id_key" ON "ringkasan"("kajian_id");

-- CreateIndex
CREATE INDEX "_kajianTorujukan_B_index" ON "_kajianTorujukan"("B");

-- CreateIndex
CREATE INDEX "dokumen_kajian_id_idx" ON "dokumen"("kajian_id");

-- AddForeignKey
ALTER TABLE "dokumen" ADD CONSTRAINT "dokumen_permohonan_id_fkey" FOREIGN KEY ("permohonan_id") REFERENCES "permohonan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dokumen" ADD CONSTRAINT "dokumen_kajian_id_fkey" FOREIGN KEY ("kajian_id") REFERENCES "kajian"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kajian" ADD CONSTRAINT "kajian_permohonan_id_fkey" FOREIGN KEY ("permohonan_id") REFERENCES "permohonan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_dipertimbangkan" ADD CONSTRAINT "pos_dipertimbangkan_kajian_id_fkey" FOREIGN KEY ("kajian_id") REFERENCES "kajian"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catatan_belajar" ADD CONSTRAINT "catatan_belajar_kajian_id_fkey" FOREIGN KEY ("kajian_id") REFERENCES "kajian"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catatan_belajar" ADD CONSTRAINT "catatan_belajar_penulis_id_fkey" FOREIGN KEY ("penulis_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tag" ADD CONSTRAINT "tag_kajian_id_fkey" FOREIGN KEY ("kajian_id") REFERENCES "kajian"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tag" ADD CONSTRAINT "tag_dokumen_id_fkey" FOREIGN KEY ("dokumen_id") REFERENCES "dokumen"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ringkasan" ADD CONSTRAINT "ringkasan_kajian_id_fkey" FOREIGN KEY ("kajian_id") REFERENCES "kajian"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_kajianTorujukan" ADD CONSTRAINT "_kajianTorujukan_A_fkey" FOREIGN KEY ("A") REFERENCES "kajian"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_kajianTorujukan" ADD CONSTRAINT "_kajianTorujukan_B_fkey" FOREIGN KEY ("B") REFERENCES "rujukan"("id") ON DELETE CASCADE ON UPDATE CASCADE;


CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "kajian_teks" ON "kajian" USING gin (to_tsvector('indonesian', "teks_cari"));
CREATE INDEX "kajian_nama_mirip" ON "kajian" USING gin ("nama_barang" gin_trgm_ops);
CREATE UNIQUE INDEX "dokumen_arsip_hash" ON "dokumen" ("hash") WHERE "permohonan_id" IS NULL AND "dibatalkan_pada" IS NULL;
CREATE UNIQUE INDEX "kajian_nomor_pksi" ON "kajian" ("nomor_pksi") WHERE "nomor_pksi" IS NOT NULL AND "dibatalkan_pada" IS NULL;
CREATE INDEX "dokumen_menunggu_baca" ON "dokumen" ("diunggah_pada") WHERE "status_baca" = 'menunggu';

INSERT INTO "pengaturan" ("id", "kunci", "nilai", "berlaku_mulai", "dasar_tertulis") VALUES
(gen_random_uuid(), 'pustaka', '{"masa_berlaku_tahun":3,"ai_lokal":false,"ai_model":"","ocr_halaman":40}', '2016-12-19', 'PMK 194/PMK.04/2016 Pasal 6 untuk masa berlaku. Sisanya spesifikasi HARMONI bagian 11, asumsi');

INSERT INTO "padanan_istilah" ("id", "jenis", "istilah", "padanan", "diubah_pada")
SELECT gen_random_uuid(), j, i, p, now() FROM (VALUES
('komposisi','susu skim',ARRAY['skim milk','susu bubuk skim','skimmed milk','skim milk powder','SMP']),
('komposisi','susu penuh',ARRAY['whole milk','full cream milk','susu full cream','whole milk powder']),
('komposisi','whey',ARRAY['dadih cair','whey powder','bubuk whey']),
('komposisi','lemak nabati',ARRAY['vegetable fat','vegetable oil','minyak nabati']),
('komposisi','minyak kelapa sawit',ARRAY['palm oil','minyak sawit']),
('komposisi','gula',ARRAY['sugar','sukrosa','sucrose']),
('komposisi','sirop glukosa',ARRAY['glucose syrup','sirup glukosa']),
('komposisi','maltodekstrin',ARRAY['maltodextrin']),
('komposisi','pati',ARRAY['starch','tepung pati']),
('komposisi','kakao',ARRAY['cocoa','cocoa powder','bubuk kakao']),
('komposisi','ekstrak kopi',ARRAY['coffee extract','kopi instan','instant coffee']),
('komposisi','rumput laut',ARRAY['seaweed','ganggang laut']),
('komposisi','polietilena',ARRAY['polyethylene','polietilen','PE film']),
('komposisi','polipropilena',ARRAY['polypropylene','polipropilen']),
('komposisi','resin epoksi',ARRAY['epoxy resin','resin epoxy']),
('komposisi','poliester',ARRAY['polyester']),
('komposisi','baja',ARRAY['steel','besi baja']),
('komposisi','baja tahan karat',ARRAY['stainless steel']),
('komposisi','aluminium',ARRAY['aluminum','alumunium']),
('komposisi','etanol',ARRAY['ethanol','etil alkohol','ethyl alcohol']),
('fungsi','bahan minuman',ARRAY['beverage base','bahan baku minuman','minuman dasar']),
('fungsi','krimer',ARRAY['creamer','non dairy creamer','krimer nabati']),
('fungsi','perisa',ARRAY['flavour','flavor','flavouring','perasa']),
('fungsi','pengemas',ARRAY['packaging','bahan kemasan']),
('fungsi','perekat',ARRAY['adhesive','lem']),
('fungsi','pengencang',ARRAY['fastener','baut','bolt']),
('fungsi','pelapis',ARRAY['coating','lapisan pelindung']),
('fungsi','suplemen makanan',ARRAY['food supplement','dietary supplement']),
('bentuk','bubuk',ARRAY['powder','serbuk']),
('bentuk','cair',ARRAY['liquid','cairan']),
('bentuk','pasta',ARRAY['paste']),
('bentuk','butiran',ARRAY['granule','granules','granul']),
('bentuk','lembaran',ARRAY['sheet','lembar tipis','film']),
('bentuk','kapsul',ARRAY['capsule','cangkang kapsul']),
('bentuk','kain',ARRAY['fabric','woven fabric','kain tenun']),
('umum','data teknis',ARRAY['technical data sheet','TDS','lembar data']),
('umum','lembar data keselamatan',ARRAY['MSDS','safety data sheet','SDS'])
) AS v(j,i,p);
