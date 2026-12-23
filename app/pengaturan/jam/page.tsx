import type { Metadata } from "next";
import { FormPengaturan } from "@/komponen/form-admin";
import { Isian } from "@/komponen/isian";
import { RiwayatPengaturan } from "@/komponen/riwayat-pengaturan";
import type { AturanJam } from "@/lib/hari-kerja";
import { ambilPengaturan } from "@/lib/pengaturan";
import { wajibPeran } from "@/lib/sesi";
import { hariIni } from "@/lib/waktu";
export const metadata: Metadata = { title: "Jam layanan" };
const NAMA = { setelah_hasil_lab: "Setelah hasil lab", sesuai_bunyi_pmk: "Sesuai bunyi PMK" };
export default async function Jam() {
  await wajibPeran("admin");
  const a = await ambilPengaturan("aturan_jam");
  return (
    <div className="tumpuk" style={{ maxWidth: 800 }}>
      <div className="rapat"><h1>Jam layanan</h1><p>Berkas lama tetap memakai aturan yang berlaku saat permohonannya diterima. Tanggal asli selalu disimpan, sehingga hitungan bisa diulang dengan acuan lain.</p></div>
      <p className="peringatan">Acuan setelah hasil lab perlu dasar tertulis. Sebelum dasarnya diisi, angkanya hanya untuk internal dan tidak dipakai untuk menjawab pihak luar.</p>
      <FormPengaturan kunci="aturan_jam" hariIni={hariIni()}>
        <fieldset>
          <legend>Acuan 30 hari kerja</legend>
          <div>
            <label className="pilih"><input type="radio" name="acuan_jam" value="setelah_hasil_lab" defaultChecked={a.acuan_jam === "setelah_hasil_lab"} />Setelah hasil lab: bila diuji lab, dihitung setelah tanggal SHPIB</label>
            <label className="pilih"><input type="radio" name="acuan_jam" value="sesuai_bunyi_pmk" defaultChecked={a.acuan_jam === "sesuai_bunyi_pmk"} />Sesuai bunyi PMK 194/PMK.04/2016 Pasal 5 ayat (1): uji lab tidak menggeser hitungan</label>
          </div>
        </fieldset>
        <div className="kisi">
          <Isian nama="batas_keputusan" type="number" label="Batas keputusan (hari kerja)" defaultValue={a.batas_keputusan} bantu="PMK 194/PMK.04/2016 Pasal 5 ayat (1)" />
          <Isian nama="batas_data" type="number" label="Batas data pemohon (hari kerja)" defaultValue={a.batas_data} bantu="PMK 194/PMK.04/2016 Pasal 4 ayat (3)" />
          <Isian nama="batas_ambil_contoh" type="number" label="Batas ambil barang contoh (hari kalender)" defaultValue={a.batas_ambil_contoh} bantu="Lampiran huruf A dan huruf D PMK 194/PMK.04/2016" />
          <Isian nama="peringatan_kuning" type="number" label="Peringatan sebelum batas (hari kerja)" defaultValue={a.peringatan_kuning} />
        </div>
      </FormPengaturan>
      <RiwayatPengaturan kunci="aturan_jam" tulis={(n: AturanJam) => `${NAMA[n.acuan_jam]}, keputusan ${n.batas_keputusan} hari kerja, data ${n.batas_data} hari kerja, ambil contoh ${n.batas_ambil_contoh} hari kalender, peringatan ${n.peringatan_kuning} hari kerja sebelum batas`} />
    </div>
  );
}
