"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { HasilKajian, HasilPustaka } from "@/lib/layanan/kajian";
import { tglPendek } from "@/lib/waktu";
import { kirim } from "./kirim";
import { TandaKajian } from "./tanda";

export const KUNCI_PUSTAKA = "harmoni-cari-pustaka";
/** Satu kotak untuk kata, nomor, pos, atau uraian barang. Alasannya selalu ikut tampil. */
export function KotakPustaka({ awal, jenis, children }: { awal: HasilPustaka; jenis: Record<string, string>; children?: ReactNode }) {
  const [q, setQ] = useState(""), [hasil, setHasil] = useState(awal), [galat, setGalat] = useState(""), [mencari, setMencari] = useState(false);
  const urutan = useRef(0), kata = q.trim();
  useEffect(() => { setQ(sessionStorage.getItem(KUNCI_PUSTAKA) ?? ""); }, []);
  useEffect(() => {
    const ini = ++urutan.current;
    if (!kata) { setHasil(awal); setGalat(""); setMencari(false); return; }
    setMencari(true);
    const t = setTimeout(async () => {
      const j = await kirim<HasilPustaka>("/api/pustaka/cari", { q: kata });
      if (ini !== urutan.current) return;
      setMencari(false);
      setGalat(j.ok ? "" : j.galat);
      if (j.ok) setHasil(j.data);
    }, 350);
    return () => clearTimeout(t);
  }, [kata, awal]);
  const kosong = !hasil.kajian.length && !hasil.rujukan.length && !hasil.catatan.length;
  return (
    <div className="tumpuk">
      <div className="isian">
        <label htmlFor="cari-pustaka">Cari di pustaka</label>
        <input id="cari-pustaka" type="search" autoComplete="off" value={q} onChange={(e) => { setQ(e.target.value); sessionStorage.setItem(KUNCI_PUSTAKA, e.target.value); }} aria-describedby="cari-pustaka-bantu" />
        <small id="cari-pustaka-bantu">Nama barang, bahan, fungsi, pos tarif, nomor PKSI, atau nomor SHPIB. Boleh juga menulis uraian barang untuk mencari yang serupa.</small>
      </div>
      {galat && <p className="galat" role="alert">{galat}</p>}
      {!kata && children}
      {!galat && <><section className="rapat" aria-busy={mencari}>
        <h2 aria-live="polite">{!kata ? "Kajian terbaru" : mencari ? "Mencari" : `${hasil.kajian.length} kajian cocok`}</h2>
        {hasil.kajian.length > 0 && <DaftarKajian isi={hasil.kajian} />}
        {kosong && !mencari && <p className="lembar">{kata ? "Tidak ada yang cocok. Coba nama bahannya, atau pos 4 digit." : "Belum ada lembar kajian."}</p>}
      </section>
      {kata && hasil.rujukan.length > 0 && <section className="rapat"><h2>Rujukan</h2><ul className="daftar">{hasil.rujukan.map((r) => <li key={r.id}><Link className="butir satu-kolom" href={`/pustaka/rujukan#r-${r.id}`} prefetch={false}><strong>{r.judul}</strong><span className="redup kecil">{jenis[r.jenis]}, {r.penulis}{r.tahun ? `, ${r.tahun}` : ""}</span></Link></li>)}</ul></section>}
      {kata && hasil.catatan.length > 0 && <section className="rapat"><h2>Catatan pembelajaran</h2><ul className="daftar">{hasil.catatan.map((c) => <li key={c.id}><Link className="butir satu-kolom" href={c.kajian_id ? `/pustaka/${c.kajian_id}` : `/pustaka/rujukan#c-${c.id}`} prefetch={false}><strong>{c.judul}</strong><span className="redup kecil">{c.pos ? `Pos ${c.pos}. ` : ""}{c.isi}</span></Link></li>)}</ul></section>}</>}
    </div>
  );
}

export function DaftarKajian({ isi, banding }: { isi: HasilKajian[]; banding?: string }) {
  return (
    <ul className="daftar">
      {isi.map((h) => (
        <li key={h.id}>
          <Link className="butir" href={`/pustaka/${h.id}`} prefetch={false}>
            <div className="redup kecil">{h.pos ?? "Belum ada pos"}</div>
            <div><strong>{h.nama}</strong><div className="redup kecil">{[h.nomor, h.tanggal && tglPendek(h.tanggal), h.perusahaan].filter(Boolean).join(", ") || "Belum ada nomor PKSI"}</div>{h.alasan.length > 0 && <div className="kecil">Mirip karena {h.alasan.join(", ")}.</div>}</div>
            <div><TandaKajian keadaan={h.keadaan} />{!h.diperiksa && <div className="redup kecil">Belum diperiksa</div>}</div>
          </Link>
          {banding && <p className="kecil ekor"><Link href={`/pustaka/bandingkan?a=${banding}&b=${h.id}`} prefetch={false} aria-label={`Bandingkan dengan ${h.nama}`}>Bandingkan</Link></p>}
        </li>
      ))}
    </ul>
  );
}
