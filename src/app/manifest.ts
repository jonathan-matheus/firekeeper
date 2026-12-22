import type { MetadataRoute } from "next";

import { COR_FUNDO, DESCRICAO } from "@/lib/identidade";

/** O que o aparelho usa para instalar o app. As imagens vêm de scripts/icones.ts. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    // Sem o id, mudar o start_url faria o aparelho ver outro app.
    id: "/",
    name: "Firekeeper",
    short_name: "Firekeeper",
    description: DESCRICAO,
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: COR_FUNDO,
    theme_color: COR_FUNDO,
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icones/icone-recortavel-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
