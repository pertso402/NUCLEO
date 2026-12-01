import type { MetadataRoute } from "next";
import { currentClient } from "@/lib/brand";

/** PWA com o nome do negócio do cliente (o ícone instalado no celular leva o nome dele). */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const c = await currentClient();
  const name = c?.name ?? "Acompanhamento";
  return {
    name,
    short_name: name.length > 12 ? name.slice(0, 12) : name,
    description: "Cronograma e entregas em tempo real.",
    start_url: "/",
    display: "standalone",
    background_color: "#0A0A0A",
    theme_color: "#0A0A0A",
    lang: "pt-BR",
    icons: [{ src: "/icone-512", sizes: "512x512", type: "image/png", purpose: "any" }],
  };
}
