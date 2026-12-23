"use client";
import { useRouter } from "next/navigation";
import { FormDialog } from "./form-dialog";
import { Bungkus, Galat, sifat } from "./isian";
import { useKabar } from "./kabar";
import { useKirim } from "./kirim";

type Calon = { id: string; nama: string; email: string | null; nadine: string };
export function PutuskanAkun({ id, nomor, calon, alasan }: { id: string; nomor: string; calon: Calon[]; alasan: [string, string][] }) {
  const router = useRouter();
  const kabar = useKabar();
  const { sibuk, galat, jalankan } = useKirim();
  return (
    <>
      <form
        className="tumpuk lembar" noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (await jalankan(`/api/importir/pengajuan/${id}/setujui`, { cocok: f.has("cocok"), wakil: f.has("wakil"), importir_id: f.getAll("importir_id") })) { kabar({ teks: "Akun aktif. Pemohon diberi tahu lewat email." }); router.push("/importir"); }
        }}
      >
        {calon.length > 0 && (
          <fieldset>
            <legend>Permohonan lama tanpa nomor identitas, dengan nama yang sama</legend>
            <div>{calon.map((c) => <label key={c.id} className="pilih"><input type="checkbox" name="importir_id" value={c.id} /><span>{c.nama}, ID Nadine {c.nadine}{c.email && <><br /><span className="redup kecil">{c.email}</span></>}</span></label>)}</div>
            <p className="redup kecil">Centang hanya bila Anda yakin permohonan itu milik perusahaan ini. Yang tidak dicentang tidak terlihat oleh akun ini.</p>
          </fieldset>
        )}
        <div>
          <label className="pilih"><input type="checkbox" name="cocok" />Nomor identitas {nomor} sudah saya cocokkan dengan data kepabeanan</label>
          <label className="pilih"><input type="checkbox" name="wakil" />Orang ini terbukti mewakili perusahaan, misalnya dari surat kuasa atau konfirmasi lewat kontak perusahaan yang tercatat</label>
        </div>
        <Galat galat={galat} />
        <div><button className="tombol utama" disabled={sibuk}>{sibuk ? "Menyimpan" : "Aktifkan akun"}</button></div>
      </form>
      <Tolak id={id} alasan={alasan} />
    </>
  );
}

function Tolak({ id, alasan }: { id: string; alasan: [string, string][] }) {
  return (
    <div>
      <FormDialog
        alamat={`/api/importir/pengajuan/${id}/tolak`} tombol="Tolak pengajuan" judul="Tolak pengajuan" simpan="Tolak pengajuan" berhasil="Pengajuan ditolak. Pemohon diberi tahu lewat email."
        anak={(g) => <Bungkus nama="alasan" label="Alasan yang dikirim ke pemohon" galat={g}><select {...sifat("alasan", g)} defaultValue=""><option value="" disabled>Pilih alasan</option>{alasan.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Bungkus>}
      />
    </div>
  );
}
