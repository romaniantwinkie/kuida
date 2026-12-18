import { Fragment } from "react";

const LINKED = /(Terms|Privacy Policy|Términos|Política de privacidad)/;

/**
 * The texting consent wording, word for word as the server records it (CONSENT_WORDING in server/sms-core.ts),
 * with the Terms and Privacy Policy names linked to the caregiver legal page.
 */
export function SmsConsentText({ text }: { text: string }) {
  return (
    <>
      {text.split(LINKED).map((part, i) =>
        LINKED.test(part) ? (
          <a key={i} href="/caregivers/legal" target="_blank" rel="noopener" className="font-medium text-ink underline underline-offset-2">
            {part}
          </a>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
