import { db } from "@/lib/db";
import { emailGagalPada } from "@/lib/email";
import { antreanSehat } from "@/lib/pekerjaan";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ sehat: true, antrean: antreanSehat(), email: !emailGagalPada() });
  } catch {
    return Response.json({ sehat: false }, { status: 503 });
  }
}
