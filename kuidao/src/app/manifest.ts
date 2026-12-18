import type { MetadataRoute } from "next";

/** Installable caregiver app. Agencies use the console in a desktop browser; caregivers add this to their phone. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/c",
    name: "Cercana",
    short_name: "Cercana",
    description: "Your caregiver profile, documents and shift offers. Tu perfil, tus documentos y tus ofertas de turno.",
    start_url: "/c?source=app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f7f9",
    theme_color: "#1D4ED8",
    categories: ["medical", "business", "productivity"],
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
