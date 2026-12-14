import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Antrian REI — Raja Emas Indonesia",
    short_name: "Antrian REI",
    description: "Sistem antrian Raja Emas Indonesia untuk kiosk, counter, layar TV, dan pantauan antrian.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f6ff",
    theme_color: "#371f76",
    icons: [
      {
        src: "/logo-rei-2.webp",
        sizes: "512x512",
        type: "image/webp",
      },
    ],
  };
}
