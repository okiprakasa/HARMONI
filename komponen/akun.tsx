"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Yakin } from "./form-dialog";
import { useKabar } from "./kabar";
import { kirim } from "./kirim";

type Keadaan = "memeriksa" | "tidak_bisa" | "ios" | "ditolak" | "mati" | "hidup";
const keByte = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Layanan push di HP sering gagal sesaat, jadi dicoba tiga kali sebelum menyerah. */
async function langganan(r: ServiceWorkerRegistration, kunci: string): Promise<PushSubscription> {
  let sebab = "";
  for (const jeda of [0, 1500, 4000]) {
    await new Promise((s) => setTimeout(s, jeda));
    try {
      return await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keByte(kunci) });
    } catch (e) {
      sebab = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
      // Sisa pendaftaran dengan kunci lama menghalangi pendaftaran baru.
      await (await r.pushManager.getSubscription().catch(() => null))?.unsubscribe().catch(() => {});
    }
  }
  throw new Error(sebab);
}

export function NotifikasiHp({ kunci }: { kunci: string }) {
  const kabar = useKabar();
  const [k, setK] = useState<Keadaan>("memeriksa");
  const [sibuk, setSibuk] = useState(false);
  const [sebab, setSebab] = useState("");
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
    setSebab("");
    const l = await langganan(r, kunci).catch((e: Error) => { setSebab(e.message); throw new Error("Notifikasi belum aktif. Ikuti langkah di layar, lalu coba lagi."); });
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
      {k === "tidak_bisa" && <p>Peramban ini tidak mendukung notifikasi, atau alamatnya belum aman (HTTPS). Hubungi admin.</p>}
      {k === "ios" && <p>Di iPhone, notifikasi membutuhkan iOS 16.4 ke atas dan HARMONI harus ditambahkan ke Layar Utama. <Link href="/panduan#pasang">Lihat caranya</Link>.</p>}
      {k === "ditolak" && <p>Notifikasi diblokir di pengaturan peramban. Izinkan untuk situs ini, lalu muat ulang halaman.</p>}
      {k === "mati" && <><p>Anda akan diberi tahu saat ada berkas baru, status berubah, atau batas waktu mendekat. Isinya hanya kalimat umum.</p><div><button className="tombol utama" type="button" disabled={sibuk} onClick={nyalakan}>{sibuk ? "Mengaktifkan" : "Aktifkan notifikasi"}</button></div>
        {sebab && <div className="peringatan rapat" data-uji="sebab">
          <p>Layanan notifikasi di perangkat ini belum menjawab. Coba berurutan:</p>
          <ol>
            <li>Matikan VPN, DNS pribadi, atau pemblokir iklan, lalu ganti antara data seluler dan Wi-Fi.</li>
            <li>Di Android, perbarui Chrome dan Layanan Google Play.</li>
            <li>Mulai ulang HP, buka HARMONI, lalu ketuk Aktifkan notifikasi lagi.</li>
          </ol>
          <p className="kecil">Keterangan untuk admin: {sebab}</p>
        </div>}</>}
      {k === "hidup" && <><p>Notifikasi aktif.</p><div className="baris"><button className="tombol" type="button" disabled={sibuk} onClick={coba}>Kirim notifikasi percobaan</button><button className="tombol polos" type="button" disabled={sibuk} onClick={matikan}>Matikan notifikasi</button></div></>}
    </section>
  );
}
export function Keluar() {
  const kabar = useKabar();
  const [sibuk, setSibuk] = useState(false);
  const [tanya, setTanya] = useState(false);
  const keluar = async (semua: boolean) => {
    sessionStorage.clear();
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
        <button type="button" className="tombol polos" disabled={sibuk} onClick={() => setTanya(true)}>Keluar dari semua perangkat</button>
      </div>
      <Yakin buka={tanya} tutup={() => setTanya(false)} judul="Keluar dari semua perangkat" tanya="Anda perlu masuk lagi di setiap perangkat, dan notifikasinya perlu diaktifkan ulang." sibuk={sibuk} kerjakan={() => void keluar(true)} />
      <p className="redup kecil">Pakai pilihan kedua bila HP hilang atau Anda lupa keluar di komputer lain.</p>
    </div>
  );
}

export function Telegram({ terhubung }: { terhubung: boolean }) {
  const kabar = useKabar();
  const router = useRouter();
  const [tautan, setTautan] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const kerjakan = async (cara: "POST" | "DELETE") => {
    setSibuk(true);
    const j = await kirim<{ tautan?: string }>("/api/telegram", {}, cara);
    setSibuk(false);
    if (!j.ok) return kabar({ teks: j.galat });
    setTautan(j.data.tautan ?? "");
    if (cara === "DELETE") { kabar({ teks: "Telegram diputus." }); router.refresh(); }
  };
  return (
    <section className="lembar rapat">
      <h2>Telegram</h2>
      {terhubung ? (
        <><p>Terhubung. Anda diberi tahu saat status permohonan berubah.</p><div><button type="button" className="tombol" disabled={sibuk} onClick={() => kerjakan("DELETE")}>Putuskan Telegram</button></div></>
      ) : tautan ? (
        <><p>Buka tautan ini di HP yang terpasang Telegram, lalu tekan Start. Tautan berlaku 15 menit dan hanya untuk Anda.</p><div className="baris"><a className="tombol" href={tautan} target="_blank" rel="noreferrer">Buka Telegram</a><button type="button" className="tombol polos" onClick={() => router.refresh()}>Periksa sambungan</button></div></>
      ) : (
        <><p>Terima kabar perubahan status lewat Telegram. Isinya hanya kalimat umum.</p><div><button type="button" className="tombol" disabled={sibuk} onClick={() => kerjakan("POST")}>Hubungkan Telegram</button></div></>
      )}
    </section>
  );
}
