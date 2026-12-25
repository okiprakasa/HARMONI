-- Langkah kedua saat masuk. Baris tanpa aktif_pada berarti pemasangannya belum dibuktikan dengan kode.
CREATE TABLE "authenticator" (
    "pengguna_id" UUID NOT NULL,
    "rahasia" TEXT NOT NULL,
    "aktif_pada" TIMESTAMPTZ,
    "langkah_terakhir" INTEGER NOT NULL DEFAULT 0,
    "cadangan" TEXT[],
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "authenticator_pkey" PRIMARY KEY ("pengguna_id"),
    CONSTRAINT "authenticator_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
