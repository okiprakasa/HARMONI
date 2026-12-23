import { connect } from "node:net";

/** Mengirim isi berkas ke ClamAV (perintah INSTREAM). Galat berarti pemindai belum siap dan perlu dicoba ulang. */
export function pindai(isi: Buffer): Promise<"bersih" | "terinfeksi"> {
  return new Promise((selesai, gagal) => {
    const s = connect(Number(process.env.CLAMAV_PORT ?? 3310), process.env.CLAMAV_HOST ?? "localhost");
    let jawab = "";
    s.setTimeout(60_000, () => s.destroy(new Error("ClamAV tidak menjawab.")));
    s.on("error", gagal);
    s.on("data", (d) => (jawab += d.toString()));
    s.on("close", () => {
      if (jawab.includes("FOUND")) selesai("terinfeksi");
      else if (/: OK/.test(jawab)) selesai("bersih");
      else gagal(new Error(`Jawaban ClamAV tidak dikenali: ${jawab.slice(0, 80)}`));
    });
    s.on("connect", () => {
      s.write("zINSTREAM\0");
      for (let i = 0; i < isi.length; i += 65_536) {
        const potong = isi.subarray(i, i + 65_536);
        const panjang = Buffer.alloc(4);
        panjang.writeUInt32BE(potong.length);
        s.write(panjang);
        s.write(potong);
      }
      s.write(Buffer.alloc(4));
    });
  });
}
