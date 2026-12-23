-- CreateEnum
CREATE TYPE "Peran" AS ENUM ('tu', 'pelaksana', 'kasi', 'kasubdit', 'direktur', 'ptsp', 'admin');

-- CreateEnum
CREATE TYPE "StatusPermohonan" AS ENUM ('terdaftar', 'dalam_disposisi', 'diterima_pelaksana', 'pemeriksaan_awal', 'permintaan_data', 'uji_lab', 'hasil_lab', 'penyusunan_kajian', 'reviu', 'persetujuan_direktur', 'terbit', 'ditolak');

-- CreateEnum
CREATE TYPE "JenisPermohonan" AS ENUM ('baru', 'peninjauan');

-- CreateEnum
CREATE TYPE "StatusFaq" AS ENUM ('draf', 'menunggu', 'tayang');

-- CreateEnum
CREATE TYPE "StatusPindai" AS ENUM ('menunggu', 'bersih', 'terinfeksi');

-- CreateEnum
CREATE TYPE "StatusKirim" AS ENUM ('antre', 'terkirim', 'gagal', 'batal');

-- CreateTable
CREATE TABLE "pengguna" (
    "id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "peran" "Peran" NOT NULL,
    "seksi" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pengguna_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "kode_hash" TEXT NOT NULL,
    "kedaluwarsa" TIMESTAMPTZ NOT NULL,
    "percobaan" INTEGER NOT NULL DEFAULT 0,
    "dipakai" TIMESTAMPTZ,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesi" (
    "id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "pengguna_id" UUID NOT NULL,
    "kedaluwarsa" TIMESTAMPTZ NOT NULL,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sesi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "importir" (
    "id" UUID NOT NULL,
    "nama" TEXT NOT NULL,
    "npwp" TEXT,
    "nomor_identitas" TEXT,
    "alamat" TEXT,
    "telepon" TEXT,
    "email" TEXT,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "importir_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permohonan" (
    "id" UUID NOT NULL,
    "id_nadine" TEXT NOT NULL,
    "kode_verifikasi" TEXT NOT NULL,
    "jenis" "JenisPermohonan" NOT NULL DEFAULT 'baru',
    "asal_id" UUID,
    "importir_id" UUID NOT NULL,
    "nama_barang" TEXT NOT NULL,
    "merek" TEXT,
    "data_pendukung" TEXT,
    "uraian" TEXT,
    "ada_contoh" BOOLEAN NOT NULL DEFAULT false,
    "contoh_diminta" BOOLEAN NOT NULL DEFAULT false,
    "pelabuhan" TEXT,
    "pos_pendapat" TEXT,
    "sedang_pib" BOOLEAN NOT NULL DEFAULT false,
    "sedang_keberatan" BOOLEAN NOT NULL DEFAULT false,
    "nomor_surat" TEXT,
    "tanggal_surat" DATE,
    "tanggal_diterima" DATE NOT NULL,
    "tanggal_lengkap" DATE NOT NULL,
    "seksi" TEXT,
    "pelaksana_id" UUID,
    "status" "StatusPermohonan" NOT NULL DEFAULT 'terdaftar',
    "nomor_pksi" TEXT,
    "tanggal_pksi" DATE,
    "pos_tetap" TEXT,
    "nomor_tolak" TEXT,
    "tanggal_tolak" DATE,
    "alasan_tolak" TEXT,
    "versi_aturan_jam" UUID,
    "aturan_jam" JSONB NOT NULL,
    "dibatalkan_pada" TIMESTAMPTZ,
    "alasan_batal" TEXT,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permohonan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "riwayat_status" (
    "id" UUID NOT NULL,
    "urutan" SERIAL NOT NULL,
    "permohonan_id" UUID NOT NULL,
    "status" "StatusPermohonan" NOT NULL,
    "tahap_luar" TEXT NOT NULL,
    "tanggal_kejadian" DATE NOT NULL,
    "dicatat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pelaku_id" UUID,
    "catatan" TEXT,
    "dibatalkan_pada" TIMESTAMPTZ,
    "dibatalkan_oleh" TEXT,

    CONSTRAINT "riwayat_status_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permintaan_data" (
    "id" UUID NOT NULL,
    "permohonan_id" UUID NOT NULL,
    "riwayat_id" UUID NOT NULL,
    "riwayat_selesai_id" UUID,
    "nomor" TEXT NOT NULL,
    "tanggal" DATE NOT NULL,
    "batas" DATE NOT NULL,
    "tanggal_lengkap" DATE,
    "dibatalkan_pada" TIMESTAMPTZ,

    CONSTRAINT "permintaan_data_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "uji_lab" (
    "id" UUID NOT NULL,
    "permohonan_id" UUID NOT NULL,
    "riwayat_id" UUID NOT NULL,
    "riwayat_selesai_id" UUID,
    "nomor_nd" TEXT NOT NULL,
    "tanggal_nd" DATE NOT NULL,
    "nomor_ceisa" TEXT,
    "nomor_shpib" TEXT,
    "tanggal_shpib" DATE,
    "dibatalkan_pada" TIMESTAMPTZ,

    CONSTRAINT "uji_lab_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "barang_contoh" (
    "id" UUID NOT NULL,
    "permohonan_id" UUID NOT NULL,
    "tanggal_terima" DATE NOT NULL,
    "jumlah" TEXT NOT NULL,
    "tanggal_diambil" DATE,

    CONSTRAINT "barang_contoh_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rujukan_nadine" (
    "id" UUID NOT NULL,
    "permohonan_id" UUID NOT NULL,
    "id_nadine" TEXT NOT NULL,
    "keterangan" TEXT NOT NULL,

    CONSTRAINT "rujukan_nadine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dokumen" (
    "id" UUID NOT NULL,
    "permohonan_id" UUID NOT NULL,
    "jenis" TEXT NOT NULL,
    "nama_berkas" TEXT NOT NULL,
    "tipe" TEXT NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "hash" TEXT NOT NULL,
    "kunci_simpan" TEXT NOT NULL,
    "pemilik_id" UUID NOT NULL,
    "status_pindai" "StatusPindai" NOT NULL DEFAULT 'menunggu',
    "dicatat_di_nadine" BOOLEAN NOT NULL DEFAULT true,
    "diunggah_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dibatalkan_pada" TIMESTAMPTZ,

    CONSTRAINT "dokumen_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hari_libur" (
    "tanggal" DATE NOT NULL,
    "keterangan" TEXT NOT NULL,
    "jenis" TEXT NOT NULL,

    CONSTRAINT "hari_libur_pkey" PRIMARY KEY ("tanggal")
);

-- CreateTable
CREATE TABLE "pengaturan" (
    "id" UUID NOT NULL,
    "urutan" SERIAL NOT NULL,
    "kunci" TEXT NOT NULL,
    "nilai" JSONB NOT NULL,
    "berlaku_mulai" DATE NOT NULL,
    "dasar_tertulis" TEXT NOT NULL,
    "pelaku_id" UUID,
    "dicatat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pengaturan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "faq" (
    "id" UUID NOT NULL,
    "urutan" SERIAL NOT NULL,
    "topik" TEXT NOT NULL,
    "pertanyaan" TEXT NOT NULL,
    "jawaban" TEXT NOT NULL,
    "dasar" TEXT NOT NULL,
    "status" "StatusFaq" NOT NULL DEFAULT 'draf',
    "usulan" JSONB,
    "catatan" TEXT,
    "diusulkan_oleh" UUID,
    "disetujui_oleh" UUID,
    "mutakhir" DATE NOT NULL,
    "diarsipkan" TIMESTAMPTZ,

    CONSTRAINT "faq_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "langganan_push" (
    "id" UUID NOT NULL,
    "pengguna_id" UUID NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "langganan_push_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifikasi" (
    "id" UUID NOT NULL,
    "kanal" TEXT NOT NULL,
    "pengguna_id" UUID,
    "email" TEXT,
    "permohonan_id" UUID,
    "riwayat_id" UUID,
    "judul" TEXT NOT NULL,
    "isi" TEXT,
    "tautan" TEXT,
    "status" "StatusKirim" NOT NULL DEFAULT 'antre',
    "percobaan" INTEGER NOT NULL DEFAULT 0,
    "galat" TEXT,
    "kunci_unik" TEXT,
    "kirim_setelah" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dibuat_pada" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dikirim_pada" TIMESTAMPTZ,

    CONSTRAINT "notifikasi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batas_laju" (
    "id" UUID NOT NULL,
    "kunci" TEXT NOT NULL,
    "waktu" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batas_laju_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "log_audit" (
    "id" UUID NOT NULL,
    "pelaku_id" UUID,
    "pelaku" TEXT NOT NULL,
    "tindakan" TEXT NOT NULL,
    "objek" TEXT NOT NULL,
    "objek_id" TEXT,
    "sebelum" JSONB,
    "sesudah" JSONB,
    "waktu" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "log_audit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pengguna_email_key" ON "pengguna"("email");

-- CreateIndex
CREATE INDEX "otp_email_dibuat_pada_idx" ON "otp"("email", "dibuat_pada");

-- CreateIndex
CREATE UNIQUE INDEX "sesi_token_hash_key" ON "sesi"("token_hash");

-- CreateIndex
CREATE INDEX "importir_nama_idx" ON "importir"("nama");

-- CreateIndex
CREATE INDEX "permohonan_id_nadine_idx" ON "permohonan"("id_nadine");

-- CreateIndex
CREATE INDEX "permohonan_status_idx" ON "permohonan"("status");

-- CreateIndex
CREATE INDEX "permohonan_pelaksana_id_idx" ON "permohonan"("pelaksana_id");

-- CreateIndex
CREATE INDEX "riwayat_status_permohonan_id_urutan_idx" ON "riwayat_status"("permohonan_id", "urutan");

-- CreateIndex
CREATE INDEX "permintaan_data_permohonan_id_idx" ON "permintaan_data"("permohonan_id");

-- CreateIndex
CREATE INDEX "uji_lab_permohonan_id_idx" ON "uji_lab"("permohonan_id");

-- CreateIndex
CREATE UNIQUE INDEX "barang_contoh_permohonan_id_key" ON "barang_contoh"("permohonan_id");

-- CreateIndex
CREATE INDEX "rujukan_nadine_id_nadine_idx" ON "rujukan_nadine"("id_nadine");

-- CreateIndex
CREATE UNIQUE INDEX "rujukan_nadine_permohonan_id_id_nadine_key" ON "rujukan_nadine"("permohonan_id", "id_nadine");

-- CreateIndex
CREATE UNIQUE INDEX "dokumen_kunci_simpan_key" ON "dokumen"("kunci_simpan");

-- CreateIndex
CREATE INDEX "dokumen_permohonan_id_idx" ON "dokumen"("permohonan_id");

-- CreateIndex
CREATE INDEX "pengaturan_kunci_berlaku_mulai_idx" ON "pengaturan"("kunci", "berlaku_mulai");

-- CreateIndex
CREATE UNIQUE INDEX "langganan_push_endpoint_key" ON "langganan_push"("endpoint");

-- CreateIndex
CREATE UNIQUE INDEX "notifikasi_kunci_unik_key" ON "notifikasi"("kunci_unik");

-- CreateIndex
CREATE INDEX "notifikasi_status_kirim_setelah_idx" ON "notifikasi"("status", "kirim_setelah");

-- CreateIndex
CREATE INDEX "batas_laju_kunci_waktu_idx" ON "batas_laju"("kunci", "waktu");

-- CreateIndex
CREATE INDEX "log_audit_waktu_idx" ON "log_audit"("waktu");

-- CreateIndex
CREATE INDEX "log_audit_objek_id_idx" ON "log_audit"("objek_id");

-- AddForeignKey
ALTER TABLE "sesi" ADD CONSTRAINT "sesi_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permohonan" ADD CONSTRAINT "permohonan_importir_id_fkey" FOREIGN KEY ("importir_id") REFERENCES "importir"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permohonan" ADD CONSTRAINT "permohonan_pelaksana_id_fkey" FOREIGN KEY ("pelaksana_id") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permohonan" ADD CONSTRAINT "permohonan_asal_id_fkey" FOREIGN KEY ("asal_id") REFERENCES "permohonan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "riwayat_status" ADD CONSTRAINT "riwayat_status_permohonan_id_fkey" FOREIGN KEY ("permohonan_id") REFERENCES "permohonan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "riwayat_status" ADD CONSTRAINT "riwayat_status_pelaku_id_fkey" FOREIGN KEY ("pelaku_id") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "permintaan_data" ADD CONSTRAINT "permintaan_data_permohonan_id_fkey" FOREIGN KEY ("permohonan_id") REFERENCES "permohonan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "uji_lab" ADD CONSTRAINT "uji_lab_permohonan_id_fkey" FOREIGN KEY ("permohonan_id") REFERENCES "permohonan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "barang_contoh" ADD CONSTRAINT "barang_contoh_permohonan_id_fkey" FOREIGN KEY ("permohonan_id") REFERENCES "permohonan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rujukan_nadine" ADD CONSTRAINT "rujukan_nadine_permohonan_id_fkey" FOREIGN KEY ("permohonan_id") REFERENCES "permohonan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dokumen" ADD CONSTRAINT "dokumen_permohonan_id_fkey" FOREIGN KEY ("permohonan_id") REFERENCES "permohonan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "langganan_push" ADD CONSTRAINT "langganan_push_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_pengguna_id_fkey" FOREIGN KEY ("pengguna_id") REFERENCES "pengguna"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_permohonan_id_fkey" FOREIGN KEY ("permohonan_id") REFERENCES "permohonan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ID Nadine hanya boleh dipakai satu permohonan yang masih berlaku. Pendaftaran yang dibatalkan boleh diulang.
CREATE UNIQUE INDEX "permohonan_id_nadine_berlaku" ON "permohonan" ("id_nadine") WHERE "dibatalkan_pada" IS NULL;

-- Log audit hanya bisa ditambah.
CREATE FUNCTION tolak_ubah_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'log_audit tidak boleh diubah'; END $$;
CREATE TRIGGER log_audit_tetap BEFORE UPDATE OR DELETE ON "log_audit" FOR EACH ROW EXECUTE FUNCTION tolak_ubah_audit();

-- Nilai awal pengaturan. Perubahan berikutnya dilakukan admin lewat layar dan menjadi baris baru.
INSERT INTO "pengaturan" ("id", "kunci", "nilai", "berlaku_mulai", "dasar_tertulis") VALUES
(gen_random_uuid(), 'aturan_jam', '{"acuan_jam":"setelah_hasil_lab","batas_keputusan":30,"batas_data":14,"batas_ambil_contoh":30,"peringatan_kuning":5}', '2016-12-19',
 'PMK 194/PMK.04/2016 Pasal 4 dan Pasal 5. Dasar tertulis untuk acuan setelah hasil lab belum diisi.'),
(gen_random_uuid(), 'kolom_tampil', '{"ptsp":{"nama":true,"pksi":true,"pos_tarif":true,"analis":true,"hitungan":false,"dokumen":false,"catatan":false},"importir":{"nama":true,"pksi":true,"pos_tarif":true,"analis":false,"hitungan":false,"dokumen":true,"catatan":false},"publik":{"nama":false,"pksi":false,"pos_tarif":false,"analis":false,"hitungan":false,"dokumen":false,"catatan":false}}', '2016-12-19', 'Spesifikasi HARMONI bagian 3'),
(gen_random_uuid(), 'masuk', '{"domain_pegawai":["contoh.go.id"],"otp_menit":10,"otp_percobaan":5,"sesi_jam":12}', '2016-12-19', 'Spesifikasi HARMONI bagian 3'),
(gen_random_uuid(), 'lacak', '{"jendela_menit":15,"per_ip":30,"per_id":10}', '2016-12-19', 'Spesifikasi HARMONI bagian 5'),
(gen_random_uuid(), 'berkas', '{"maks_mb":25}', '2016-12-19', 'Spesifikasi HARMONI bagian 8, asumsi'),
(gen_random_uuid(), 'notifikasi', '{"push":true,"email":true,"tunda_detik":60}', '2016-12-19', 'Spesifikasi HARMONI bagian 9');
