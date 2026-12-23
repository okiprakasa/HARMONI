import type { Prisma } from "@/lib/db";
/** Lembar yang belum dicocokkan dengan berkasnya, atau masih punya usulan tag. */
export const perluDiperiksa: Prisma.kajianWhereInput = { dibatalkan_pada: null, OR: [{ diperiksa_pada: null, permohonan_id: null }, { tag: { some: { status: "usulan" } } }] };
