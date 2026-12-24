-- Topik mengumpulkan naskah Nadine tentang satu urusan yang bukan permohonan PKSI.
-- Yang disimpan hanya kepala naskahnya dan tindak lanjutnya. Isi dan berkas suratnya tetap di Nadine.
CREATE TABLE "topik" (
    "id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "keterangan" TEXT,
    "pemilik_id" UUID NOT NULL,
    "dibagikan" BOOLEAN NOT NULL DEFAULT false,
    "selesai_pada" TIMESTAMPTZ,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dibatalkan_pada" TIMESTAMPTZ,
    CONSTRAINT "topik_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "topik_pemilik_id_fkey" FOREIGN KEY ("pemilik_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
-- Satu nama satu topik bagi pemiliknya, tanpa membedakan huruf besar, spasi, dan garis bawah.
CREATE UNIQUE INDEX "topik_nama_kunci" ON "topik"("pemilik_id", (lower(regexp_replace("nama", '[\s_-]+', '', 'g')))) WHERE "dibatalkan_pada" IS NULL;

CREATE TABLE "naskah_topik" (
    "id" UUID NOT NULL,
    "topik_id" UUID NOT NULL,
    "kunci" TEXT NOT NULL,
    "nomor" TEXT,
    "hal" TEXT NOT NULL,
    "jenis" TEXT NOT NULL,
    "asal" TEXT NOT NULL DEFAULT 'masuk',
    "urgensi" TEXT,
    "tanggal" DATE,
    "tanggal_surat" DATE,
    "id_nadine" TEXT[],
    "tag" TEXT[],
    "rujukan" TEXT[],
    "dibaca_pada" TIMESTAMPTZ,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dibatalkan_pada" TIMESTAMPTZ,
    CONSTRAINT "naskah_topik_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "naskah_topik_topik_id_fkey" FOREIGN KEY ("topik_id") REFERENCES "topik"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "naskah_topik_topik_id_kunci_key" ON "naskah_topik"("topik_id", "kunci");

CREATE TABLE "tindak_lanjut" (
    "id" UUID NOT NULL,
    "topik_id" UUID NOT NULL,
    "naskah_id" UUID,
    "isi" TEXT NOT NULL,
    "pelaku" TEXT,
    "tenggat" DATE,
    "selesai_pada" TIMESTAMPTZ,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dibatalkan_pada" TIMESTAMPTZ,
    CONSTRAINT "tindak_lanjut_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "tindak_lanjut_topik_id_fkey" FOREIGN KEY ("topik_id") REFERENCES "topik"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "tindak_lanjut_naskah_id_fkey" FOREIGN KEY ("naskah_id") REFERENCES "naskah_topik"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "tindak_lanjut_topik_id_tenggat_idx" ON "tindak_lanjut"("topik_id", "tenggat");
