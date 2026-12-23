import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "HARMONI", short_name: "HARMONI", description: "Himpunan Arsip dan Monitoring Klasifikasi", lang: "id",
    start_url: "/", scope: "/", display: "standalone", background_color: "#F7F8FA", theme_color: "#14294B",
    icons: [
      { src: "/ikon/192.png", sizes: "192x192", type: "image/png" }, { src: "/ikon/512.png", sizes: "512x512", type: "image/png" },
      { src: "/ikon/maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
