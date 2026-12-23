import type { Metadata } from "next";
import Link from "next/link";
import { FormTinjau } from "@/komponen/aksi-pustaka";
import { wajibPeran } from "@/lib/sesi";
export const metadata: Metadata = { title: "Tandai perlu ditinjau" };
export default async function Tinjau() {
  const p = await wajibPeran("admin", "kasi"), admin = p.peran === "admin";
  return (
    <div className="tumpuk" style={{ maxWidth: 800 }}>
      <div className="rapat"><h1>Tandai kajian perlu ditinjau</h1><p>Dipakai saat ketentuan klasifikasi berubah, misalnya BTKI diperbarui. Dasarnya PMK 194/PMK.04/2016 Pasal 10 huruf a.</p></div>
      <FormTinjau bukaLembar={!admin} />
      <p>{admin ? <Link href="/pengaturan">Kembali ke pengaturan</Link> : <Link href="/pustaka">Kembali ke pustaka</Link>}</p>
    </div>
  );
}
