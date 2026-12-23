// Membuat berkas .env berisi kunci acak. Berkas yang sudah ada tidak ditimpa.
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import * as webpush from "web-push";

if (existsSync(".env")) {
  console.log("Berkas .env sudah ada, tidak diubah.");
  process.exit(0);
}
const vapid = webpush.generateVAPIDKeys();
writeFileSync(
  ".env",
  `DATABASE_URL=postgresql://harmoni:harmoni@localhost:5432/harmoni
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
# Pita peringatan "hanya data fiktif". Kosongkan hanya setelah aplikasi berada di server resmi.
MODE_PROTOTIPE=ya
`,
  { mode: 0o600 },
);
console.log("Berkas .env dibuat.");
