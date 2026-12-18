export type Audience = "agency" | "caregiver";
export type Copy = { en: string; es: string };

export const audienceFromPath = (pathname: string): Audience =>
  pathname === "/caregivers" || pathname.startsWith("/caregivers/") ? "caregiver" : "agency";

export const SITE_NAV: Record<Audience, { href: string; label: Copy }[]> = {
  agency: [
    { href: "/#how", label: { en: "How it works", es: "Cómo funciona" } },
    { href: "/#product", label: { en: "Product", es: "Producto" } },
    { href: "/pricing", label: { en: "Pricing", es: "Precios" } },
    { href: "/app", label: { en: "Demo office", es: "Oficina de prueba" } },
  ],
  caregiver: [
    { href: "/caregivers#vault", label: { en: "Document vault", es: "Mis documentos" } },
    { href: "/caregivers#how", label: { en: "How it works", es: "Cómo funciona" } },
    { href: "/caregivers#pricing", label: { en: "Pricing", es: "Precio" } },
    { href: "/caregivers#faq", label: { en: "FAQ", es: "Preguntas" } },
  ],
};

export const SITE_CTA: Record<Audience, { login: string; cta: { href: string; label: Copy } }> = {
  agency: { login: "/sign-in", cta: { href: "/signup/agency", label: { en: "Start free", es: "Empiece gratis" } } },
  caregiver: { login: "/caregivers/sign-in", cta: { href: "/caregivers/signup", label: { en: "Join free", es: "Únete gratis" } } },
};
