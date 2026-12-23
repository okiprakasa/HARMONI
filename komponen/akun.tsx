"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useKabar } from "./kabar";
import { kirim } from "./kirim";

type Keadaan = "memeriksa" | "tidak_bisa" | "ios" | "ditolak" | "mati" | "hidup";
const keByte = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export function NotifikasiHp({ kunci }: { kunci: string }) {
  const kabar = useKabar();
  const [k, setK] = useState<Keadaan>("memeriksa");
  const [sibuk, setSibuk] = useState(false);
  useEffect(() => {
    void (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        const ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
        return setK(ios ? "ios" : "tidak_bisa");
      }
      if (Notification.permission === "denied") return setK("ditolak");
      const r = await navigator.serviceWorker.getRegistration();
      setK((await r?.pushManager.getSubscription()) ? "hidup" : "mati");
    })();
  }, []);
  const kerjakan = async (f: () => Promise<string>) => {
    setSibuk(true);
    try { kabar({ teks: await f() }); } catch (e) { kabar({ teks: e instanceof Error ? e.message : "Notifikasi belum bisa diaktifkan. Coba lagi." }); } finally { setSibuk(false); }
  };
  const nyalakan = () => kerjakan(async () => {
    if ((await Notification.requestPermission()) !== "granted") { setK(Notification.permission === "denied" ? "ditolak" : "mati"); return "Izin notifikasi belum diberikan."; }
    const r = await navigator.serviceWorker.ready;
    const l = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keByte(kunci) }).catch(() => { throw new Error("Peramban tidak bisa menghubungi layanan notifikasi. Periksa sambungan internet."); });
    const j = await kirim("/api/push", l.toJSON());
    if (!j.ok) { await l.unsubscribe(); throw new Error(j.galat); }
    setK("hidup");
    return "Notifikasi aktif di perangkat ini.";
  });
  const matikan = () => kerjakan(async () => {
    const l = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (l) { await kirim("/api/push", { endpoint: l.endpoint }, "DELETE"); await l.unsubscribe(); }
    setK("mati");
    return "Notifikasi dimatikan di perangkat ini.";
  });
  const coba = () => kerjakan(async () => { const j = await kirim("/api/push/coba", {}); return j.ok ? "Notifikasi percobaan dikirim." : j.galat; });
  return (
    <section className="lembar rapat">
      <h2>Notifikasi di perangkat ini</h2>
      {k === "memeriksa" && <p className="redup">Memeriksa.</p>}
      {k === "tidak_bisa" && <p>Peramban ini tidak mendukung notifikasi, atau HARMONI tidak dibuka lewat HTTPS.</p>}
      {k === "ios" && <p>Di iPhone, notifikasi membutuhkan iOS 16.4 ke atas dan HARMONI harus ditambahkan ke Layar Utama. <Link href="/panduan">Lihat caranya</Link>.</p>}
      {k === "ditolak" && <p>Notifikasi diblokir di pengaturan peramban. Izinkan untuk situs ini, lalu muat ulang halaman.</p>}
      {k === "mati" && <><p>Anda akan diberi tahu saat ada berkas baru, status berubah, atau batas waktu mendekat. Isinya hanya kalimat umum.</p><div><button className="tombol utama" type="button" disabled={sibuk} onClick={nyalakan}>Aktifkan notifikasi</button></div></>}
      {k === "hidup" && <><p>Notifikasi aktif.</p><div className="baris"><button className="tombol" type="button" disabled={sibuk} onClick={coba}>Kirim notifikasi percobaan</button><button className="tombol polos" type="button" disabled={sibuk} onClick={matikan}>Matikan</button></div></>}
    </section>
  );
}
export function Keluar() {
  const kabar = useKabar();
  const [sibuk, setSibuk] = useState(false);
  const keluar = async (semua: boolean) => {
    if (semua && !confirm("Keluar dari semua perangkat? Anda perlu masuk lagi di setiap perangkat, dan notifikasinya perlu diaktifkan ulang.")) return;
    setSibuk(true);
    // Perangkat bersama tidak boleh tetap menerima notifikasi orang yang sudah keluar.
    const l = await navigator.serviceWorker?.getRegistration().then((r) => r?.pushManager?.getSubscription()).catch(() => null);
    if (l && !semua) await kirim("/api/push", { endpoint: l.endpoint }, "DELETE");
    const j = await kirim(semua ? "/api/keluar/semua" : "/api/keluar", {});
    if (!j.ok) { setSibuk(false); return kabar({ teks: j.galat }); }
    await l?.unsubscribe().catch(() => {});
    location.assign("/");
  };
  return (
    <div className="rapat">
      <div className="baris">
        <button type="button" className="tombol" disabled={sibuk} onClick={() => keluar(false)}>Keluar</button>
        <button type="button" className="tombol polos" disabled={sibuk} onClick={() => keluar(true)}>Keluar dari semua perangkat</button>
      </div>
      <p className="redup kecil">Pakai pilihan kedua bila HP hilang atau Anda lupa keluar di komputer lain.</p>
    </div>
  );
}
