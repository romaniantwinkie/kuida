"use client";

import { useState, useTransition } from "react";
import { BadgeCheck, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { setScreened } from "@/server/actions/offers";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const long = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** The day this office checked the caregiver's Clearinghouse eligibility. Text offers go only to screened caregivers. */
export function ScreenedOn({ caregiverId, firstName, screenedOn, textsOn }: { caregiverId: string; firstName: string; screenedOn: string | null; textsOn: boolean }) {
  const toast = useToast();
  const [value, setValue] = useState(screenedOn ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = (next: string | null) =>
    start(async () => {
      setError(null);
      const r = await setScreened({ caregiverId, screenedOn: next });
      if (!r.ok) return setError(r.error);
      if (!next) setValue("");
      toast(next ? `Screening date saved for ${firstName}.` : `Screening date cleared for ${firstName}.`);
    });

  return (
    <Card className="p-5">
      <p className="eyebrow">Screening</p>
      <p className="mt-2 flex items-start gap-2 text-sm">
        <BadgeCheck className={screenedOn ? "mt-0.5 size-4 shrink-0 text-ok" : "mt-0.5 size-4 shrink-0 text-muted"} />
        {screenedOn ? `Your office checked ${firstName}'s Clearinghouse eligibility on ${long(screenedOn)}.` : `Not screened by your office yet. Text offers go only to screened caregivers.`}
      </p>
      <form
        className="mt-4 flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (value) save(value);
        }}
      >
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Date you checked</span>
          <input
            type="date"
            max={today()}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "screened-error" : undefined}
            className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm"
          />
        </label>
        <Button type="submit" disabled={pending || !value || value === screenedOn}>
          Save date
        </Button>
        {screenedOn && (
          <Button type="button" variant="ghost" disabled={pending} onClick={() => save(null)}>
            Clear date
          </Button>
        )}
      </form>
      {error && (
        <p id="screened-error" role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      <p className="mt-4 flex items-start gap-2 text-sm text-muted">
        <MessageSquareText className="mt-0.5 size-4 shrink-0" />
        {textsOn ? `${firstName} gets shift offers by text.` : `${firstName} has texts turned off, so offers can't go by text.`}
      </p>
    </Card>
  );
}
