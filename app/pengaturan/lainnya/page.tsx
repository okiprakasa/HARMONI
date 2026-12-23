import type { Metadata } from "next";
import { FormPengaturan } from "@/komponen/form-admin";
import { Bungkus, Isian } from "@/komponen/isian";
import { ambilPengaturan } from "@/lib/pengaturan";
import { wajibPeran } from "@/lib/sesi";
import { hariIni } from "@/lib/waktu";
export const metadata: Metadata = { title: "Masuk, notifikasi, tiket, dan berkas" };
export default async function Lainnya() {
  await wajibPeran("admin");
  const [m, l, b, n, t] = await Promise.all([ambilPengaturan("masuk"), ambilPengaturan("lacak"), ambilPengaturan("berkas"), ambilPengaturan("notifikasi"), ambilPengaturan("tiket")]);
  const h = hariIni();
  return (
    <div className="tumpuk" style={{ maxWidth: 800 }}>
      <h1>Masuk, notifikasi, tiket, dan berkas</h1>
      <h2>Masuk pegawai</h2>
      <FormPengaturan kunci="masuk" hariIni={h} susun="ya">
        <Bungkus nama="domain_pegawai" label="Domain email dinas" bantu="Satu domain per baris."><textarea id="domain_pegawai" name="domain_pegawai" defaultValue={m.domain_pegawai.join("\n")} rows={2} /></Bungkus>
        <div className="kisi"><Isian nama="otp_menit" type="number" label="Masa berlaku kode (menit)" defaultValue={m.otp_menit} /><Isian nama="otp_percobaan" type="number" label="Percobaan per kode" defaultValue={m.otp_percobaan} /><Isian nama="sesi_jam" type="number" label="Lama tetap masuk (jam)" defaultValue={m.sesi_jam} /></div>
      </FormPengaturan>
      <h2>Notifikasi</h2>
      <FormPengaturan kunci="notifikasi" hariIni={h} susun="ya">
        <div><label className="pilih"><input type="checkbox" name="push" defaultChecked={n.push} />Notifikasi HP</label><label className="pilih"><input type="checkbox" name="email" defaultChecked={n.email} />Email ke pemohon</label><label className="pilih"><input type="checkbox" name="telegram" defaultChecked={n.telegram ?? false} />Telegram untuk yang menghubungkan akunnya</label>{!process.env.TELEGRAM_BOT_TOKEN && <p className="redup kecil">Bot Telegram belum dipasang di server, jadi pilihan ini belum berpengaruh.</p>}</div>
        <Isian nama="tunda_detik" type="number" label="Jeda sebelum email status dikirim (detik)" defaultValue={n.tunda_detik} bantu="Memberi waktu untuk mengurungkan status yang salah pilih." />
      </FormPengaturan>
      <h2>Tanya analis</h2>
      <FormPengaturan kunci="tiket" hariIni={h} susun="ya"><Isian nama="target_jawab_hari" type="number" label="Target jawaban pertama (hari kerja)" defaultValue={t.target_jawab_hari} bantu="Tiket yang lewat target naik ke Kasi." /></FormPengaturan>
      <h2>Lacak publik</h2>
      <FormPengaturan kunci="lacak" hariIni={h} susun="ya"><div className="kisi"><Isian nama="jendela_menit" type="number" label="Percobaan dihitung dalam (menit)" defaultValue={l.jendela_menit} /><Isian nama="per_ip" type="number" label="Percobaan per alamat IP" defaultValue={l.per_ip} /><Isian nama="per_id" type="number" label="Percobaan per ID Nadine" defaultValue={l.per_id} /></div></FormPengaturan>
      <h2>Berkas</h2>
      <FormPengaturan kunci="berkas" hariIni={h} susun="ya"><div className="kisi"><Isian nama="maks_mb" type="number" label="Ukuran paling besar per berkas (MB)" defaultValue={b.maks_mb} /><Isian nama="maks_importir_mb" type="number" label="Jumlah unggahan importir per permohonan (MB)" defaultValue={b.maks_importir_mb ?? 200} /></div></FormPengaturan>
    </div>
  );
}
