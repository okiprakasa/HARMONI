import { describe, expect, it } from "vitest";
import { bacaPermohonan, bacaSurat } from "@/lib/pustaka/formulir";
import { bacaDisposisi, bacaNaskah, cariTanggal, cocokkan, langkahDariHal, naskahDariSurat, nomorUntuk, permohonanMasuk, ringkasDisposisi, soalPksi } from "@/lib/pustaka/nadine";

// Susunannya mengikuti layar Nadine. Nama, nomor, dan tanggalnya fiktif.
const TABEL = [
  "Tindak Lanjut Naskah Dinas", "Nama\tKementerian/Lembaga\tTanggal Disposisi\tStatus\tTanggal Aksi",
  "Direktorat Contoh [BC.99]\t\t05-10-2026 14:03\tDiarsipkan\t05-10-2026 14:03", "Subdirektorat Contoh [BC.991]\t\t05-10-2026 16:05\tDiarsipkan\t06-10-2026 08:05",
  "Seksi Contoh I [BC.9911]\t\t06-10-2026 08:05\tDiarsipkan\t07-10-2026 09:10", "Analis Contoh Satu\t\t\tDiarsipkan\t15-12-2026 19:11", "Seksi Contoh I [BC.9911]\t\t07-10-2026 16:13\tDiarsipkan\t07-10-2026 16:13", "5", "1 - 1 dari 1", "Batal",
].join("\n");
const HARAPAN = { diterima: "2026-10-05", disposisi: "2026-10-05", seksi: "Seksi Contoh I", pelaksana: "Analis Contoh Satu", sampai: "2026-10-07" };

describe("disposisi dari Nadine", () => {
  it("tanggal diterima dari baris pertama, sampai di pelaksana dari tindakan Seksi", () => expect(ringkasDisposisi(bacaDisposisi(TABEL))).toEqual(HARAPAN));
  it("tetap terbaca bila setiap sel menjadi baris sendiri", () => expect(ringkasDisposisi(bacaDisposisi(TABEL.replace(/\t+/g, "\n")))).toEqual(HARAPAN));
  it("tetap terbaca bila semuanya menjadi satu baris", () => expect(ringkasDisposisi(bacaDisposisi(TABEL.split("\n").slice(2, 7).join(" ").replace(/\t+/g, " ")))).toEqual(HARAPAN));
  it("belum sampai ke pelaksana", () => expect(ringkasDisposisi(bacaDisposisi(TABEL.split("\n").slice(0, 5).join("\n")))).toMatchObject({ pelaksana: null, sampai: null, seksi: "Seksi Contoh I" }));
  // Panel Riwayat menampilkan semua tingkat sekaligus, sedangkan tabelnya harus dibuka satu per satu.
  const GARIS = ["Riwayat", "Tindak Lanjut Disposisi", "Tindak Lanjut ND", "none", "Tanggal Aksi", "15-12-2026, 19:11", "Pengirim", "Seksi Contoh I (Kepala Contoh)", "Tujuan", "Analis Contoh Satu", "Tanggal Kirim", "07-10-2026, 16:13", "Status", "Diarsipkan",
    "none", "Tanggal Aksi", "07-10-2026, 16:13", "Pengirim", "Subdirektorat Contoh (Kasubdit Contoh)", "Tujuan", "Seksi Contoh I [BC.9911]", "Tanggal Kirim", "06-10-2026, 08:05", "Status", "Diarsipkan",
    "none", "Tanggal Aksi", "06-10-2026, 08:05", "Pengirim", "Direktorat Contoh (Direktur Contoh)", "Tujuan", "Subdirektorat Contoh [BC.991]", "Tanggal Kirim", "05-10-2026, 14:03", "Status", "Diarsipkan", "Riwayat ND", "©2026"].join("\n");
  it("garis waktu di panel Riwayat memberi hasil yang sama dengan tabelnya", () => expect(ringkasDisposisi(bacaDisposisi(GARIS))).toEqual(HARAPAN));
  it("garis waktu dipakai bila tabel yang ikut tersalin belum dibuka semua", () => expect(ringkasDisposisi(bacaDisposisi(`${GARIS}\n${TABEL.split("\n").slice(0, 3).join("\n")}`))).toEqual(HARAPAN));
  it("yang belum ditindaklanjuti pelaksana tetap terbaca", () => expect(ringkasDisposisi(bacaDisposisi(GARIS.replace("15-12-2026, 19:11\n", "").replace("Diarsipkan", "Belum Dibaca")))).toEqual(HARAPAN));
  it("teks lain tidak dianggap disposisi", () => expect(ringkasDisposisi(bacaDisposisi("Halo, ini bukan tabel."))).toBeNull());
});

const KARTU = `S-900/BC.99/2026 Biasa
PKSI a.n. PT Rasa Contoh Abadi - Keripik Contoh
Seksi Contoh I
ID: 90000001
TagND: Contoh
ND-901/BC.99/BC.991/2026
25 Nov
Permohonan Pengujian Contoh Barang a.n. PT Rasa Contoh Abadi - Saus
Contoh Pedas
Seksi Contoh I
ID: 90000002
TagND: Penting
- Biasa
Permohonan PKSI PT Boga Contoh Jaya - Mi Contoh
Seksi Contoh I
ID: 90000003`;
describe("kartu naskah dari Nadine", () => {
  const n = bacaNaskah(KARTU);
  it("nomor, hal, ID, perusahaan, dan barang", () => {
    expect(n).toHaveLength(3);
    expect(n[0]).toMatchObject({ nomor: "S-900/BC.99/2026", id_nadine: "90000001", perusahaan: "PT Rasa Contoh Abadi", barang: "Keripik Contoh", ke: "terbit" });
    expect(n[1]).toMatchObject({ nomor: "ND-901/BC.99/BC.991/2026", tanggal: null, tanggal_disposisi: "2026-11-25", barang: "Saus Contoh Pedas", ke: "uji_lab" });
    expect(n[2]).toMatchObject({ nomor: null, id_nadine: "90000003", perusahaan: "PT Boga Contoh Jaya", barang: "Mi Contoh", ke: null });
  });
  it("awalan [Tembusan] dari Nadine bukan bagian dari hal", () => {
    const t = bacaNaskah("ND-902/BC.99/2026\nBiasa\n23 Des\n[Tembusan] Permohonan PKSI a.n. PT Boga Contoh Jaya - Mi Contoh\nSubdirektorat Contoh\nID: 90000004", "2026-12-25");
    expect(t).toMatchObject([{ nomor: "ND-902/BC.99/2026", hal: "Permohonan PKSI a.n. PT Boga Contoh Jaya - Mi Contoh", perusahaan: "PT Boga Contoh Jaya", barang: "Mi Contoh" }]);
    expect(permohonanMasuk(t[0]!)).toBe(true);
  });
  it("mencocokkan ke berkas yang benar, dan kosong bila ragu", () => {
    const berkas = [{ id_nadine: "1", nama: "Keripik Contoh", perusahaan: "PT Rasa Contoh Abadi" }, { id_nadine: "2", nama: "Saus Contoh Pedas", perusahaan: "PT Rasa Contoh Abadi" }, { id_nadine: "90000003", nama: "Lain", perusahaan: "PT Lain" }];
    expect(n.map((x) => cocokkan(x, berkas)?.id_nadine)).toEqual(["1", "2", "90000003"]);
    expect(cocokkan({ ...n[0]!, hal: "PKSI a.n. PT Rasa Contoh Abadi" }, berkas)).toBeNull();
    expect(cocokkan({ ...n[0]!, hal: "PKSI a.n. PT Tidak Dikenal - Keripik Contoh" }, berkas)).toBeNull();
  });
  it("alasan penolakan diambil dari suratnya, dan dikosongkan bila tidak tertulis jelas", () => {
    const surat = (isi: string) => bacaSurat(`Nomor : S-41/BC.99/2026\nTanggal : 23 Desember 2026\nHal : Penolakan Permohonan PKSI a.n. PT Rasa Contoh Abadi\n\n${isi}\n`).alasan;
    expect(surat("Permohonan Saudara ditolak karena data pendukung tidak\nlengkap. Demikian disampaikan.")).toBe("data pendukung tidak lengkap");
    expect(surat("Bersama ini disampaikan penolakan atas permohonan Saudara. Demikian disampaikan.")).toBeUndefined();
  });
  it("surat untuk permohonan lama atau barang lain tidak dicocokkan ke permohonan baru", () => {
    const berkas = [{ id_nadine: "1", nama: "Keripik Contoh", perusahaan: "PT Rasa Contoh Abadi", diterima: "2026-12-01" }], tolak = (tanggal: string, hal: string) => cocokkan(bacaNaskah(`S-41/BC.99/2026\nBiasa\n${tanggal}\n${hal}\nDirektorat Contoh\nID: 90000009`)[0]!, berkas)?.id_nadine;
    expect(tolak("23 Des", "Penolakan Permohonan PKSI a.n. PT Rasa Contoh Abadi")).toBe("1");
    expect(tolak("04 Sep", "Penolakan Permohonan PKSI a.n. PT Rasa Contoh Abadi")).toBeUndefined();
    expect(tolak("23 Des", "Penolakan Permohonan PKSI a.n. PT Rasa Contoh Abadi - Lampu Meja")).toBeUndefined();
  });
  it("hal naskah menunjuk langkahnya", () => {
    expect(["Permintaan Data Tambahan PT X", "Penyampaian SHPIB", "Penolakan Permohonan PKSI", "Undangan Rapat"].map((h) => langkahDariHal(h, "S-1/2026"))).toEqual(["permintaan_data", "hasil_lab", "ditolak", null]);
  });
});

describe("satu halaman daftar Nadine", () => {
  const kartu = (nomor: string, tgl: string, hal: string, unit: string, id: string, tag = "") => `${nomor}\nBiasa\n${tgl}\n${hal}\n${unit}\nID: ${id}\ncontent_copy\n${tag}`;
  const HALAMAN = `–\n\nSurat Masuk\nDisposisi Keluar\nDisposisi Masuk\nKonsep\n1 - 10 dari 167\n${[
    kartu("S-333/BC.99/2026", "21 Des", "PKSI a.n. PT. Contoh Maju -- Keripik Contoh", "Direktorat Contoh", "90000011", "TagND:\nK1\nPenting\n+1 lainnya\n"),
    kartu("S-41/BC.99/BC.991/2026", "23 Des", "Pemberitahuan Penolakan Permohonan PKSI a.n PT Contoh Jaya Tbk. – Teh Contoh (melati, mawar)", "Seksi Contoh I", "90000012"),
    kartu("-", "28 Des", "PERMOHONAN PKSI PT CONTOH LAMA -- SAUS CONTOH", "Seksi Contoh I", "90000013"),
    kartu("003/CTH-PKSI/XI/2026", "19 Nov", "Permohonan PKSI PT Contoh Kering - Kertas Contoh dalam bentuk lembaran dan dikemas dalam kemas... selengkapnya", "Direktorat Contoh", "90000014"),
    kartu("ND-31/BC.9911/2026", "08 Sep", "Penerusan Permohonan PKSI a.n. PT Contoh Terus", "Seksi Contoh I", "90000015"),
    kartu("PRIN-9/CTH.3/2026", "16 Nov", "Surat Perintah Pejabat Penerbit SHPIB dan Pemeriksa Dokumen Pengujian", "Seksi Contoh Lab", "90000016"),
    kartu("ND-12/BC.98/2026", "16 Nov", "Permintaan Data Dukung Kaleidoskop Contoh (56/ST-104/CTH/2026)", "Seksi Contoh I", "90000017"),
  ].join("")}©2026`;
  const n = bacaNaskah(HALAMAN, "2026-12-24");
  it("semua kartu terbaca utuh", () => {
    expect(n.map((x) => [x.id_nadine, x.nomor])).toEqual([["90000011", "S-333/BC.99/2026"], ["90000012", "S-41/BC.99/BC.991/2026"], ["90000013", null], ["90000014", "003/CTH-PKSI/XI/2026"], ["90000015", "ND-31/BC.9911/2026"], ["90000016", "PRIN-9/CTH.3/2026"], ["90000017", "ND-12/BC.98/2026"]]);
    expect(n[0]).toMatchObject({ perusahaan: "PT. Contoh Maju", barang: "Keripik Contoh", ke: "terbit", terpotong: false });
    expect(n[1]).toMatchObject({ perusahaan: "PT Contoh Jaya Tbk.", barang: "Teh Contoh (melati, mawar)", ke: "ditolak" });
    expect(n[2]).toMatchObject({ perusahaan: "PT CONTOH LAMA", barang: "SAUS CONTOH", ke: null });
    expect(n[3]).toMatchObject({ barang: "Kertas Contoh dalam bentuk lembaran dan dikemas dalam kemas", terpotong: true });
  });
  it("tanggal di tab Disposisi tidak dianggap tanggal surat, dan tahunnya yang terakhir lewat", () => {
    expect(n.slice(0, 5).map((x) => [x.tanggal, x.tanggal_disposisi])).toEqual([["2026-12-21", null], [null, "2026-12-23"], [null, "2025-12-28"], ["2026-11-19", null], ["2026-09-08", null]]);
  });
  it("hanya naskah PKSI yang ditanyakan", () => {
    expect(n.map((x) => soalPksi(x.hal))).toEqual([true, true, true, true, false, false, false]);
    expect(n.map(permohonanMasuk)).toEqual([false, false, true, true, false, false, false]);
    expect(n.slice(4).map((x) => x.ke).slice(0, 2)).toEqual([null, null]);
    expect(langkahDariHal("Permohonan Pengembalian Sisa Contoh Barang a.n. PT Contoh Maju", "ND-1/2026")).toBeNull();
  });
  it("nomor surat pengantar tidak dipakai sebagai nomor PKSI", () => {
    expect([nomorUntuk("terbit", "S-333/BC.99/2026"), nomorUntuk("terbit", "12/PKSI/BC.99/2026"), nomorUntuk("ditolak", "S-41/BC.99/2026")]).toEqual([null, "12/PKSI/BC.99/2026", "S-41/BC.99/2026"]);
  });
  const META = "Download\nNaskah ND\nDetail Naskah Dinas\nRiwayat Konsep\nMetadata\nTrack Surat\n-\nUrgensi\nBiasa\nTanggal\n04-12-2026\nPerihal\nPermohonan PKSI PT Contoh Kering - Kertas Contoh dalam bentuk lembaran dan dikemas dalam kemasan kecil\nJenis\nSurat\nSifat\nBiasa\nPengirim\nPT CONTOH KERING\nTipe TTD\nPenanda Tanganan\nLampiran\nKode Peraturan\nKlasifikasi\n[CT1.2] Klasifikasi contoh\nEmail Pengirim\nsurat@perusahaan.contoh\nTujuan Unit Kemenkeu\n1\nDirektorat Contoh [BC.99]";
  it("panel Metadata: judul utuh, tanggal bertahun, dan email", () => {
    expect(bacaNaskah(META)).toMatchObject([{ nomor: null, id_nadine: null, tanggal: "2026-12-04", perusahaan: "PT Contoh Kering", barang: "Kertas Contoh dalam bentuk lembaran dan dikemas dalam kemasan kecil", email: "surat@perusahaan.contoh", terpotong: false }]);
  });
  it("daftar dan Metadata tersalin bersama: ID diambil dari kartunya", () => {
    const h = bacaNaskah(`${HALAMAN}\n${META}`, "2026-12-24");
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ id_nadine: "90000014", tanggal: "2026-12-04", terpotong: false });
  });
});

it("tanggal yang tidak ada tidak pernah diterima", () => {
  expect(cariTanggal("31-02-2026")).toBeNull();
  expect(cariTanggal("tanggal 9 September 2026")).toBe("2026-09-09");
  expect(cariTanggal("25 Nov")).toBeNull();
});

describe("formulir Lampiran huruf A", () => {
  const FORM = `PERMOHONAN PENETAPAN KLASIFIKASI SEBELUM IMPOR
  Nama Perusahaan  : PT Uji Formulir Contoh  Nomor Pokok Wajib Pajak:
Tanggal  : 5 Oktober 2026  Alamat Perusahaan  : Jalan Contoh Nomor 9, Jakarta  01.234.567.8-901.000
  Telp/Fax/Email  Nomor Identitas:
  yang dapat dihubungi  : 021-5550100 / pemohon@perusahaan.contoh  CTH-0099
dengan ini mengajukan permohonan penetapan klasifikasi atas barang impor berupa:
Uraian Barang  : Saus Contoh Pedas 1L
Merek dan tipe/model  : Contoh A1
Data pendukung (brosur/leaflet/foto)  : Brosur, MSDS
Contoh Barang  : Ada
Rencana pelabuhan pemasukan  : Tanjung Priok
Penjelasan mengenai barang yang diajukan (proses pembuatan, dsb) : Cabai digiling
lalu dimasak dengan gula.
Pendapat Pos Tarif  : 2103.90.19
Dengan ini saya menyatakan`;
  it("mengisi yang terbaca", () => {
    expect(bacaPermohonan(FORM)).toMatchObject({
      perusahaan: "PT Uji Formulir Contoh", alamat: "Jalan Contoh Nomor 9, Jakarta", npwp: "012345678901000", email: "pemohon@perusahaan.contoh", telepon: "021-5550100", tanggal_surat: "2026-10-05",
      nama_barang: "Saus Contoh Pedas 1L", merek: "Contoh A1", data_pendukung: "Brosur, MSDS", pelabuhan: "Tanjung Priok", uraian: "Cabai digiling lalu dimasak dengan gula.", pos_pendapat: "21039019",
    });
  });
  it("formulir kosong tidak mengisi titik-titik", () => expect(bacaPermohonan("PERMOHONAN PENETAPAN KLASIFIKASI\nNama Perusahaan : .......... (4) ..........\nUraian Barang : .......... (9) ..........\n")).toEqual({}));
  it("surat dinas", () => expect(bacaSurat("NOTA DINAS\nNOMOR ND-11/CTH/2026\nYth. Kepala Balai Contoh\nTanggal : 12 Agustus 2026")).toEqual({ nomor: "ND-11/CTH/2026", tanggal: "2026-08-12" }));
  // Susunannya mengikuti keluaran pdftotext dari keputusan yang ditandatangani secara elektronik.
  it("PKSI: nomor keputusan, tanggal tanda tangan, dan pos tarif", () => {
    const h = bacaSurat(`KEMENTERIAN CONTOH
                    PENETAPAN KLASIFIKASI SEBELUM IMPOR
                    Nomor : 12/PKSI/BC.99/2026
Berdasarkan surat permohonan Saudara Nomor: - tanggal 10 November 2026 hal Permohonan
Penetapan Klasifikasi Sebelum Impor Atas Nama:
Nama Perusahaan :                               Nomor Pokok Wajib Pajak :
PT Contoh Rasa                                  00.000.000.0-000.000
Identifikasi barang :
              Keripik Contoh merupakan makanan ringan. (Hasil pengujian Nomor SHPIB-1/CTH/2026 tanggal 8 Desember 2026)
Pos Tarif : 1905.90.80
                                                Jakarta, 21 Desember 2026`);
    expect(h).toEqual({ nomor: "12/PKSI/BC.99/2026", tanggal: "2026-12-21", pos_tetap: "1905.90.80", hal: "PKSI a.n. PT Contoh Rasa - Keripik Contoh" });
    expect(naskahDariSurat(h)).toMatchObject({ perusahaan: "PT Contoh Rasa", barang: "Keripik Contoh", ke: "terbit" });
  });
  it("surat penolakan: tanggal di baris nomor, hal yang bersambung", () => {
    const h = bacaSurat(`Nomor     : S-41/BC.99/BC.991/2026                    23 Desember 2026
Sifat     : Biasa
Hal       : Pemberitahuan Penolakan Permohonan PKSI
            a.n. PT Contoh Rasa - Teh Contoh
Yth. Pimpinan PT Contoh Rasa
Sehubungan dengan surat Saudara nomor 1/CTH/2026 tanggal 1 Desember 2026`);
    expect(h).toEqual({ nomor: "S-41/BC.99/BC.991/2026", tanggal: "2026-12-23", hal: "Pemberitahuan Penolakan Permohonan PKSI a.n. PT Contoh Rasa - Teh Contoh" });
    expect(naskahDariSurat(h).ke).toBe("ditolak");
  });
});
