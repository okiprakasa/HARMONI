// Membuat berkas .env berisi kunci acak. Berkas yang sudah ada tidak ditimpa.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import * as webpush from "web-push";

const vapid = webpush.generateVAPIDKeys();
const isi = `DATABASE_URL=postgresql://harmoni:harmoni@localhost:5432/harmoni
APP_URL=http://localhost:3000
# Kunci untuk mengenkripsi NPWP dan membuat hash kode. Bila hilang, NPWP tidak bisa dibaca lagi.
KUNCI_RAHASIA=${randomBytes(32).toString("base64")}
SMTP_HOST=localhost
SMTP_PORT=1025
SMTP_USER=
SMTP_PASS=
EMAIL_PENGIRIM=HARMONI <harmoni@contoh.go.id>
VAPID_PUBLIC_KEY=${vapid.publicKey}
VAPID_PRIVATE_KEY=${vapid.privateKey}
VAPID_KONTAK=mailto:harmoni@contoh.go.id
CLAMAV_HOST=localhost
CLAMAV_PORT=3310
FOLDER_BERKAS=./penyimpanan
# Data contoh terisi dan pemeriksaan server resmi dilewati. Kosongkan setelah aplikasi berada di server resmi.
MODE_PROTOTIPE=ya
# Khusus uji coba: salinan kode masuk semua akun contoh dikirim ke Gmail ini. Boleh kosong.
# Sandinya "sandi aplikasi" 16 huruf dari https://myaccount.google.com/apppasswords, bukan sandi akun Google.
KODE_UJI_GMAIL=
KODE_UJI_SANDI=
`;
try {
  writeFileSync(".env", isi, { mode: 0o600, flag: "wx" });
  console.log("Berkas .env dibuat.");
} catch (e) {
  if (e.code !== "EEXIST") throw e;
  console.log("Berkas .env sudah ada, tidak diubah.");
}
// Setiap commit diperiksa dulu dari kunci rahasia. Di luar hasil git clone, langkah ini dilewati.
if (spawnSync("git", ["config", "core.hooksPath", ".githooks"], { stdio: "ignore" }).status === 0) console.log("Pemeriksa rahasia aktif di setiap commit.");
