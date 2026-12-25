import { z } from "zod";
import { lepaskan } from "@/lib/layanan/authenticator";
import { rute } from "@/lib/rute";
export const DELETE = rute({ peran: ["admin", "tu"], skema: z.object({}) }, ({ p, params }) => lepaskan(p, params.id));
