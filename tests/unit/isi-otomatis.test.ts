import { describe, expect, it } from "vitest";
import { bacaPermohonan, bacaSurat } from "@/lib/pustaka/formulir";
import { bacaDisposisi, bacaNaskah, cariTanggal, cocokkan, langkahDariHal, ringkasDisposisi } from "@/lib/pustaka/nadine";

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
    expect(n[1]).toMatchObject({ nomor: "ND-901/BC.99/BC.991/2026", tanggal: "2026-11-25", barang: "Saus Contoh Pedas", ke: "uji_lab" });
    expect(n[2]).toMatchObject({ nomor: null, id_nadine: "90000003", perusahaan: "PT Boga Contoh Jaya", barang: "Mi Contoh", ke: null });
  });
  it("mencocokkan ke berkas yang benar, dan kosong bila ragu", () => {
    const berkas = [{ id_nadine: "1", nama: "Keripik Contoh", perusahaan: "PT Rasa Contoh Abadi" }, { id_nadine: "2", nama: "Saus Contoh Pedas", perusahaan: "PT Rasa Contoh Abadi" }, { id_nadine: "90000003", nama: "Lain", perusahaan: "PT Lain" }];
    expect(n.map((x) => cocokkan(x, berkas)?.id_nadine)).toEqual(["1", "2", "90000003"]);
    expect(cocokkan({ ...n[0]!, hal: "PKSI a.n. PT Rasa Contoh Abadi" }, berkas)).toBeNull();
    expect(cocokkan({ ...n[0]!, hal: "PKSI a.n. PT Tidak Dikenal - Keripik Contoh" }, berkas)).toBeNull();
  });
  it("hal naskah menunjuk langkahnya", () => {
    expect(["Permintaan Data Tambahan PT X", "Penyampaian SHPIB", "Penolakan Permohonan PKSI", "Undangan Rapat"].map((h) => langkahDariHal(h, "S-1/2026"))).toEqual(["permintaan_data", "hasil_lab", "ditolak", null]);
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
});
