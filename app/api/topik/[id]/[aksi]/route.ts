import { z } from "zod";
import { transaksi } from "@/lib/layanan/permohonan";
import { aturTindak, aturTopik, PEMAKAI_TOPIK, simpanIsi, skemaIsi, skemaNaskah, skemaTindak, skemaTopik, skemaUbahNaskah, tambahNaskah, tambahTindak, tarikNaskah, ubahNaskah, ubahTopik } from "@/lib/layanan/topik";
import { rute } from "@/lib/rute";
import { pilihAksi } from "@/lib/rute-aksi";

const peran = PEMAKAI_TOPIK;
export const POST = pilihAksi({
  ubah: rute({ peran, skema: skemaTopik }, ({ p, isi, params }) => transaksi((k) => ubahTopik(k, params.id, isi, p))),
  bagikan: rute({ peran, skema: z.strictObject({ dibagikan: z.boolean() }) }, ({ p, isi, params }) => transaksi((k) => aturTopik(k, params.id, isi, p))),
  keadaan: rute({ peran, skema: z.strictObject({ selesai: z.boolean() }) }, ({ p, isi, params }) => transaksi((k) => aturTopik(k, params.id, isi, p))),
  tarik: rute({ peran, skema: z.strictObject({}) }, ({ p, params }) => transaksi((k) => aturTopik(k, params.id, { hapus: true }, p))),
  naskah: rute({ peran, skema: skemaNaskah }, ({ p, isi, params }) => transaksi((k) => tambahNaskah(k, params.id, isi, p))),
  "ubah-naskah": rute({ peran, skema: skemaUbahNaskah }, ({ p, isi, params }) => transaksi((k) => ubahNaskah(k, params.id, isi, p))),
  "tarik-naskah": rute({ peran, skema: z.object({ naskah_id: z.uuid() }) }, ({ p, isi, params }) => transaksi((k) => tarikNaskah(k, params.id, isi.naskah_id, p))),
  isi: rute({ peran, skema: skemaIsi }, ({ p, isi, params }) => transaksi((k) => simpanIsi(k, params.id, isi, p))),
  tindak: rute({ peran, skema: skemaTindak }, ({ p, isi, params }) => transaksi((k) => tambahTindak(k, params.id, isi, p))),
  "atur-tindak": rute({ peran, skema: z.object({ tindak_id: z.uuid(), selesai: z.boolean().optional(), hapus: z.literal(true).optional() }) }, ({ p, isi, params }) => transaksi((k) => aturTindak(k, params.id, isi, p))),
});
