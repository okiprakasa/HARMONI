import { templat } from "@/lib/layanan/impor";
import { ambilPengguna } from "@/lib/sesi";

export async function GET() {
  if ((await ambilPengguna())?.peran !== "tu") return Response.json({ galat: "Hanya TU yang bisa mengambil templat ini." }, { status: 403 });
  return new Response(new Uint8Array(await templat()), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="templat-impor-harmoni.xlsx"',
    },
  });
}
