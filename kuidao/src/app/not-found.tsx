import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui/button";

export const metadata = { title: "Page not found" };

/** Branded 404 with a way back for both audiences. Never a dead end. */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[80vh] max-w-xl flex-col items-start justify-center px-4 py-16 sm:px-6">
      <Logo href="/" />
      <p className="eyebrow mt-10">Page not found</p>
      <h1 className="mt-3 font-display text-4xl tracking-tight">We couldn&apos;t find that page.</h1>
      <p className="mt-3 text-muted">
        The link may be old or mistyped.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/">
          Go to the agency site <ArrowRight aria-hidden="true" className="size-4" />
        </ButtonLink>
        <ButtonLink href="/caregivers" variant="secondary">
          I&apos;m a caregiver
        </ButtonLink>
      </div>
    </main>
  );
}
