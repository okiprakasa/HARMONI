"use client";
import { useEffect, useRef, useState } from "react";

type Penangkap = { tempel?: (teks: string) => boolean; berkas?: (b: File[]) => void; letak: () => Element | null };
/** Bagian layar yang siap menerima. Yang paling akhir dibuka didahulukan, dan jendela yang terbuka menutupi halaman di belakangnya. */
const daftar: Penangkap[] = [];
const berlaku = (punya: "tempel" | "berkas") => {
  if (document.querySelector("dialog.tanya")) return [];
  const jendela = [...document.querySelectorAll("dialog[open]")].at(-1);
  return daftar.filter((p) => p[punya] && p.letak() && (!jendela || jendela.contains(p.letak()))).reverse();
};

const saatTempel = (e: ClipboardEvent) => {
  const teks = e.clipboardData?.getData("text/plain") ?? "", asal = e.target instanceof Element ? e.target.closest("input:not([type=checkbox], [type=radio], [type=date]), textarea, [contenteditable]") : null;
  // Tempelan biasa ke dalam isian dibiarkan. Yang diambil alih hanya salinan Nadine yang banyak baris, karena isian satu baris akan merusaknya.
  if (!teks.trim() || (asal && !(asal instanceof HTMLInputElement && teks.trim().split("\n").length > 3))) return;
  for (const p of berlaku("tempel")) if (p.tempel!(teks)) return e.preventDefault();
};

let dalam = 0, jam: ReturnType<typeof setTimeout> | undefined;
const pendengar = new Set<(seret: boolean) => void>();
const kabari = (seret: boolean) => { clearTimeout(jam); if (!seret) dalam = 0; for (const p of pendengar) p(seret); };
/** Berkas yang jatuh di luar tempatnya akan dibuka peramban dan menutup halaman beserta isiannya, jadi selalu ditahan. Tombol pilih berkas bawaan tetap menerima sendiri. */
const terima = (e: DragEvent): boolean => {
  if (!e.dataTransfer?.types.includes("Files") || (e.target instanceof HTMLInputElement && e.target.type === "file")) return false;
  e.preventDefault();
  const ada = berlaku("berkas").length > 0;
  if (!ada) e.dataTransfer.dropEffect = "none";
  return ada;
};
const masuk = (e: DragEvent) => { if (terima(e) && ++dalam === 1) kabari(true); };
// Peramban kadang tidak mengabari saat berkasnya keluar dari layar, jadi layarnya juga menutup bila tidak ada gerakan lagi.
const diAtas = (e: DragEvent) => { if (terima(e)) { clearTimeout(jam); jam = setTimeout(() => kabari(false), 1500); } };
const keluar = () => { if (dalam && --dalam === 0) kabari(false); };
const lepas = (e: DragEvent) => {
  const ada = terima(e), b = [...(e.dataTransfer?.files ?? [])];
  kabari(false);
  if (ada && b.length) berlaku("berkas")[0]!.berkas!(b);
};

/** Menerima tempelan dan berkas yang dijatuhkan di mana saja di layar. Mengembalikan true selama berkas sedang diseret di atas layar. */
export function useTangkap(p: Penangkap): boolean {
  const kini = useRef(p), [seret, setSeret] = useState(false), adaBerkas = Boolean(p.berkas);
  useEffect(() => { kini.current = p; });
  useEffect(() => {
    const saya: Penangkap = { letak: () => kini.current.letak(), tempel: kini.current.tempel && ((t) => kini.current.tempel!(t)), berkas: adaBerkas ? (b) => kini.current.berkas?.(b) : undefined };
    const dengar = (s: boolean) => setSeret(s && adaBerkas && berlaku("berkas")[0] === saya);
    if (!daftar.length) { document.addEventListener("paste", saatTempel); for (const [n, f] of ACARA) document.addEventListener(n, f as EventListener); }
    daftar.push(saya); pendengar.add(dengar);
    return () => {
      daftar.splice(daftar.indexOf(saya), 1); pendengar.delete(dengar);
      if (!daftar.length) { document.removeEventListener("paste", saatTempel); for (const [n, f] of ACARA) document.removeEventListener(n, f as EventListener); }
    };
  }, [adaBerkas]);
  return seret;
}
const ACARA = [["dragenter", masuk], ["dragover", diAtas], ["dragleave", keluar], ["drop", lepas]] as const;
