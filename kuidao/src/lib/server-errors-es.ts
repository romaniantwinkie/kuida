/**
 * Spanish for the messages the agency-side server actions return (formal usted).
 * The server answers in English; the console shows these when the office reads Spanish.
 * A message not listed here is shown as the server sent it.
 */
const ES: Record<string, string> = {
  "Check the highlighted field and try again.": "Revise el campo marcado e inténtelo de nuevo.",
  "Check the highlighted field.": "Revise el campo marcado.",
  "Check the search and try again.": "Revise la búsqueda e inténtelo de nuevo.",
  "Check what you're changing.": "Revise lo que está cambiando.",
  "Check what you're sharing.": "Revise lo que está compartiendo.",
  "Connect with this caregiver first.": "Primero conéctese con este cuidador.",
  "End time must be different from the start time.": "La hora de fin debe ser distinta a la de inicio.",
  "Enter an email like name@agency.com.": "Escriba un correo como nombre@agencia.com.",
  "Enter the date you checked, like 2026-12-18.": "Escriba la fecha en que lo revisó, por ejemplo 2026-12-18.",
  "Enter the expiry date the state shows.": "Escriba la fecha de vencimiento que muestra el estado.",
  "Import up to 500 caregivers at a time.": "Importe hasta 500 cuidadores a la vez.",
  "None of these caregivers can get an offer right now. They need texts or app alerts turned on.":
    "Ninguno de estos cuidadores puede recibir una oferta ahora. Necesitan tener activados los textos o las alertas de la app.",
  "Only the agency owner can change the plan.": "Solo el dueño de la agencia puede cambiar el plan.",
  "Only the agency owner can manage billing.": "Solo el dueño de la agencia puede administrar la facturación.",
  "Only the office owner can change the document list.": "Solo el dueño de la oficina puede cambiar la lista de documentos.",
  "Only the office owner can invite teammates.": "Solo el dueño de la oficina puede invitar compañeros.",
  "Only the office owner can remove teammates.": "Solo el dueño de la oficina puede quitar compañeros.",
  "Pick a plan.": "Elija un plan.",
  "Pick at least one caregiver.": "Elija al menos un cuidador.",
  "Pick the documents to request.": "Elija los documentos que quiere pedir.",
  "Pick who to invite.": "Elija a quién invitar.",
  "That email belongs to a caregiver account. Use a work email.": "Ese correo pertenece a una cuenta de cuidador. Use un correo de trabajo.",
  "That person already belongs to an office on Cercana.": "Esa persona ya pertenece a una oficina en Cercana.",
  "That request is no longer open.": "Esa solicitud ya no está abierta.",
  "That teammate isn't on this office.": "Ese compañero no está en esta oficina.",
  "The date you checked can't be in the future.": "La fecha de revisión no puede ser en el futuro.",
  "The same document is on the list twice.": "El mismo documento está dos veces en la lista.",
  "The top of the pay range must be at least the bottom.": "El pago máximo debe ser igual o mayor que el mínimo.",
  "There are no rows to import.": "No hay filas para importar.",
  "This caregiver isn't available on Cercana right now.": "Este cuidador no está disponible en Cercana ahora.",
  "This shift can't be edited. It may have been cancelled.": "Este turno no se puede editar. Puede que se haya cancelado.",
  "Unknown document. Add it as a custom document instead.": "Documento desconocido. Agréguelo como documento personalizado.",
  "Unknown document.": "Documento desconocido.",
  "Unknown status.": "Estado desconocido.",
  "We couldn't find that caregiver.": "No encontramos a ese cuidador.",
  "We couldn't find that office.": "No encontramos esa oficina.",
  "We couldn't find that request.": "No encontramos esa solicitud.",
  "We couldn't find that shift.": "No encontramos ese turno.",
  "You can't remove yourself as the owner.": "No puede quitarse a sí mismo como dueño.",
  "You've already asked. We'll email you when they answer.": "Ya lo pidió. Le avisamos por correo cuando respondan.",
  "Your office can connect with caregivers once your license is verified.": "Su oficina podrá conectarse con cuidadores cuando su licencia esté verificada.",
  "Your office can request documents once your license is verified.": "Su oficina podrá pedir documentos cuando su licencia esté verificada.",
  "Your office can send shift offers once your license is verified.": "Su oficina podrá enviar ofertas de turno cuando su licencia esté verificada.",
  "That didn't work. Try again.": "No funcionó. Inténtelo de nuevo.",
};

/** The server's message in the office's language. */
export function serverMsg(msg: string, lang: "en" | "es"): string {
  return lang === "es" ? (ES[msg] ?? msg) : msg;
}
