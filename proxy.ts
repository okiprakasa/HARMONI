import { NextResponse, type NextRequest } from "next/server";

/** Kebijakan isi halaman: tidak ada skrip, huruf, atau gambar dari luar server sendiri. */
export function proxy(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  // Tunnel uji coba berganti alamat, jadi hanya server resmi yang mewajibkan https.
  if (!process.env.MODE_PROTOTIPE && process.env.APP_URL?.startsWith("https://")) res.headers.set("Strict-Transport-Security", "max-age=31536000");
  return res;
}

export const config = { matcher: [{ source: "/((?!api|_next/static|_next/image|ikon|sw.js|manifest.webmanifest|favicon.ico).*)" }] };
