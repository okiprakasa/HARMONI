"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "./dialog";
import { FormDialog } from "./form-dialog";
import { Galat, Isian } from "./isian";
import { useKirim } from "./kirim";

type Pasang = { rahasia: string; alamat: string; qr: { sisi: number; garis: string } };
export function Authenticator({ aktif, sisa }: { aktif: boolean; sisa: number }) {
  const { sibuk, galat, setGalat, jalankan } = useKirim();
  const [pasang, setPasang] = useState<Pasang | null>(null);
  const [cadangan, setCadangan] = useState<string[] | null>(null);
  const [tersalin, setTersalin] = useState<"" | "ya" | "gagal">("");
  const router = useRouter(), judul = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (cadangan) judul.current?.focus(); }, [cadangan]);
  const salin = async (teks: string) => { try { await navigator.clipboard.writeText(teks); setTersalin("ya"); } catch { setTersalin("gagal"); } };
  // Ditulis di tempatnya, karena kabar di bawah layar tertutup dialog.
  const hasilSalin = <span className="kecil" role="status">{tersalin === "ya" ? "Sudah disalin." : tersalin === "gagal" ? "Belum bisa menyalin. Blok teksnya, lalu salin sendiri." : ""}</span>;
  // Bukan di dialog, supaya kode yang hanya tampil sekali ini tidak hilang karena salah ketuk.
  if (cadangan) return (
    <section className="lembar rapat">
      <h2 ref={judul} tabIndex={-1}>Simpan kode cadangan</h2>
      <p>Authenticator sudah aktif. Kode ini dipakai untuk masuk bila HP hilang, masing-masing sekali. Simpan di tempat selain HP itu.</p>
      <p className="peringatan">Kode ini tidak ditampilkan lagi setelah Anda meninggalkan halaman ini.</p>
      <ul className="kode-cadangan">{cadangan.map((k) => <li key={k}>{k}</li>)}</ul>
      <div className="baris"><button type="button" className="tombol" onClick={() => salin(cadangan.join("\n"))}>Salin semua</button><button type="button" className="tombol" onClick={() => { setCadangan(null); router.refresh(); }}>Sudah saya simpan</button>{hasilSalin}</div>
    </section>
  );
  return (
    <section className="lembar rapat">
      <h2>Authenticator</h2>
      {aktif ? (
        <>
          <p>Terpasang. Setiap masuk membutuhkan kode email dan kode dari aplikasi authenticator.</p>
          <p className={sisa > 2 ? "redup kecil" : "peringatan"}>Sisa kode cadangan: {sisa}.{sisa <= 2 && " Matikan lalu pasang lagi untuk mendapat kode cadangan baru."}</p>
          <div><FormDialog alamat="/api/authenticator" cara="DELETE" tombol="Matikan authenticator" judul="Matikan authenticator" simpan="Matikan authenticator" berhasil="Authenticator dimatikan."
            anak={(g) => <><p>Setelah ini, akun Anda hanya dijaga kode email.</p><Isian nama="kode" label="Kode authenticator atau kode cadangan" className="kode" autoComplete="one-time-code" maxLength={13} galat={g} /></>} /></div>
        </>
      ) : (
        <>
          <p>Pengaman tambahan. Setelah dipasang, orang yang bisa membuka email Anda tetap tidak bisa masuk tanpa HP Anda.</p>
          <div><button type="button" className="tombol" disabled={sibuk} onClick={async () => { const h = await jalankan<Pasang>("/api/authenticator", {}); if (h) { setTersalin(""); setPasang(h); } }}>{sibuk && !pasang ? "Menyiapkan" : "Pasang authenticator"}</button></div>
          {!pasang && <Galat galat={galat} />}
        </>
      )}
      <Dialog buka={Boolean(pasang)} tutup={() => { setGalat(null); setPasang(null); }} judul="Pasang authenticator">
        {pasang && (
          <form className="tumpuk" noValidate onSubmit={async (e) => {
            e.preventDefault();
            const h = await jalankan<{ kode_cadangan: string[] }>("/api/authenticator", { kode: new FormData(e.currentTarget).get("kode") }, "PUT");
            if (h) { setTersalin(""); setPasang(null); setCadangan(h.kode_cadangan); }
          }}>
            <h2>Pasang authenticator</h2>
            <ol className="langkah-bantuan">
              <li><span>Pasang Google Authenticator atau Microsoft Authenticator di HP.</span></li>
              <li><div className="rapat">
                <span>Pindai kode ini dari aplikasinya. Bila HARMONI dibuka di HP yang sama, <a href={pasang.alamat}>buka langsung di aplikasi authenticator</a>.</span>
                <svg className="qr" viewBox={`-4 -4 ${pasang.qr.sisi + 8} ${pasang.qr.sisi + 8}`} role="img" aria-label="Kode QR untuk aplikasi authenticator" shapeRendering="crispEdges"><path d={pasang.qr.garis} /></svg>
                <span className="kecil">Tidak bisa memindai? Ketik kunci ini: <strong className="kunci">{pasang.rahasia.match(/.{1,4}/g)?.join(" ")}</strong></span>
                <div className="baris"><button type="button" className="tombol polos" onClick={() => salin(pasang.rahasia)}>Salin kunci</button>{hasilSalin}</div>
              </div></li>
              <li><Isian nama="kode" label="Isi 6 angka yang tampil di aplikasinya" className="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={7} galat={galat} /></li>
            </ol>
            <Galat galat={galat} kolom={["kode"]} />
            <div className="baris"><button className="tombol utama" disabled={sibuk}>{sibuk ? "Memeriksa" : "Aktifkan authenticator"}</button><button type="button" className="tombol" onClick={() => { setGalat(null); setPasang(null); }}>Tidak jadi</button></div>
          </form>
        )}
      </Dialog>
    </section>
  );
}
