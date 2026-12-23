import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return Response.json({ sehat: true });
  } catch {
    return Response.json({ sehat: false }, { status: 503 });
  }
}
