import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ARTe · Clientes",
    short_name: "ARTe",
    description: "Cronograma e entregas da ARTe em tempo real.",
    start_url: "/",
    display: "standalone",
    background_color: "#0A0A0A",
    theme_color: "#0A0A0A",
    lang: "pt-BR",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icone-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
