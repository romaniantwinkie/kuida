export const BRAND = "Cercana";

export const LEGAL_LINE = {
  en: "Software for licensed home care providers in every state. We are not a nurse registry, home health agency, or employer. Caregivers contract with the agency, not with us.",
  es: "Software para proveedores de cuidado en casa con licencia en todos los estados. No somos un registro de enfermería, una agencia de salud en el hogar ni un empleador. Los cuidadores tienen contrato con la agencia, no con nosotros.",
};

type Copy = { en: string; es: string };

export type Plan = {
  /** Stored on the agency at signup. "search" is the office plan; older rows may say "pro". */
  id: "search" | "network";
  name: Copy;
  /** Price per location per month after the free months; null = priced with each group. */
  monthly: number | null;
  blurb: Copy;
  seats: Copy;
  features: Copy[];
  highlight?: boolean;
};

/** Only what works today. Things still being built are in COMING_NEXT, never in a plan. */
export const PLANS: Plan[] = [
  {
    id: "search",
    name: { en: "Office", es: "Oficina" },
    monthly: 149,
    blurb: { en: "Everything Cercana does, for one licensed location.", es: "Todo lo que hace Cercana, para una oficina con licencia." },
    seats: { en: "Unlimited coordinators and shifts", es: "Coordinadores y turnos ilimitados" },
    highlight: true,
    features: [
      { en: "Ranked matches, with the points behind every score", es: "Candidatos ordenados, con los puntos de cada calificación" },
      { en: "Map search around any visit address", es: "Búsqueda en el mapa alrededor de cualquier dirección" },
      { en: "Shift offers by text in English or Spanish", es: "Ofertas de turno por texto en inglés o español" },
      { en: "Your document checklist, shared from the caregiver's vault", es: "Su lista de documentos, compartida desde la bóveda del cuidador" },
      { en: "A record of every offer, reply and document view", es: "Registro de cada oferta, respuesta y documento visto" },
    ],
  },
  {
    id: "network",
    name: { en: "Group", es: "Grupo" },
    monthly: null,
    blurb: { en: "Several locations under one owner.", es: "Varias oficinas del mismo dueño." },
    seats: { en: "Priced with you", es: "Precio a su medida" },
    features: [
      { en: "Everything in Office, at every location", es: "Todo lo de Oficina, en cada oficina" },
      { en: "One onboarding call per location", es: "Una llamada de inicio por oficina" },
      { en: "One invoice for the group", es: "Una sola factura para el grupo" },
    ],
  },
];

/** Being built now. Shown on the pricing page without a price or a date. */
export const COMING_NEXT: Copy[] = [
  { en: "Offers that go out in rounds and refill when someone passes", es: "Ofertas por rondas que se vuelven a enviar cuando alguien no puede" },
  { en: "A morning summary of overnight call-outs", es: "Un resumen cada mañana de las ausencias de la noche" },
  { en: "One roster shared across a group's locations", es: "Una sola lista de cuidadores para todas las oficinas del grupo" },
];

export const RESULT_CAP = 15;

/** Launch offer for agencies. */
export const FOUNDING_OFFER = { agencies: 50, freeMonths: 6 } as const;
