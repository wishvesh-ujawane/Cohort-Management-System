import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { wording } from "@/core/wording/catalogue";
import { getEnv } from "@/server/env";
import { Button } from "@/ui/components/button";
import { StatusBadge, type StatusTone } from "@/ui/components/status-badge";
import { TextField } from "@/ui/components/text-field";

export const metadata: Metadata = {
  title: wording("gallery.title"),
  robots: { index: false, follow: false },
};

const BADGES: ReadonlyArray<{ tone: StatusTone; label: string }> = [
  { tone: "neutral", label: wording("status.draft") },
  { tone: "in-progress", label: wording("status.scheduled") },
  { tone: "confirmed", label: wording("status.delivered") },
  { tone: "needs-attention", label: wording("status.overdue") },
  { tone: "failed", label: wording("status.failed") },
  { tone: "unknown", label: wording("status.unknown") },
];

const VARIANTS = ["primary", "secondary"] as const;
const SIZES = ["sm", "md", "lg"] as const;

// The component gallery exists only outside production (ARCHITECTURE §4.2).
export default function DesignGalleryPage() {
  if (getEnv().APP_ENV === "production") {
    notFound();
  }

  return (
    <main className="mx-auto max-w-form-wide px-16 py-32 tablet:px-24 wide:px-32">
      <h1 className="text-page-title">{wording("gallery.title")}</h1>
      <p className="mt-8 text-text-secondary">{wording("gallery.intro")}</p>

      <section aria-labelledby="gallery-buttons" className="mt-32">
        <h2 id="gallery-buttons" className="text-section-title">
          {wording("gallery.buttons")}
        </h2>
        <dl className="mt-16 grid gap-16">
          {VARIANTS.map((variant) => (
            <div key={variant} className="grid gap-8">
              <dt className="text-label">{wording(`gallery.${variant}`)}</dt>
              <dd className="flex flex-wrap items-center gap-12">
                {SIZES.map((size) => (
                  <Button
                    key={size}
                    variant={variant}
                    size={size}
                    testId={`gallery-button-${variant}-${size}`}
                  >
                    {wording("gallery.sampleAction")}
                  </Button>
                ))}
              </dd>
            </div>
          ))}
          <div className="grid gap-8">
            <dt className="text-label">{wording("gallery.disabled")}</dt>
            <dd className="flex flex-wrap items-center gap-12">
              <Button
                variant="primary"
                disabled
                aria-describedby="gallery-disabled-reason"
                testId="gallery-button-primary-disabled"
              >
                {wording("gallery.sampleAction")}
              </Button>
              <Button
                disabled
                aria-describedby="gallery-disabled-reason"
                testId="gallery-button-secondary-disabled"
              >
                {wording("gallery.sampleAction")}
              </Button>
              <span
                id="gallery-disabled-reason"
                className="text-caption text-text-muted"
              >
                {wording("gallery.disabledReason")}
              </span>
            </dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="gallery-text-fields" className="mt-32">
        <h2 id="gallery-text-fields" className="text-section-title">
          {wording("gallery.textFields")}
        </h2>
        <div className="mt-16 grid max-w-form gap-16">
          <TextField
            id="gallery-field-default"
            type="email"
            label={wording("gallery.fieldLabel")}
            hint={wording("gallery.fieldHint")}
            testId="gallery-field-default"
          />
          <TextField
            id="gallery-field-error"
            type="email"
            label={wording("gallery.fieldLabel")}
            defaultValue="name@"
            error={wording("gallery.fieldError")}
            testId="gallery-field-error"
          />
          <TextField
            id="gallery-field-read-only"
            label={wording("gallery.fieldReadOnly")}
            defaultValue="name@example.com"
            readOnly
            testId="gallery-field-read-only"
          />
          <TextField
            id="gallery-field-disabled"
            label={wording("gallery.disabled")}
            hint={wording("gallery.disabledReason")}
            disabled
            testId="gallery-field-disabled"
          />
        </div>
      </section>

      <section aria-labelledby="gallery-status" className="mt-32">
        <h2 id="gallery-status" className="text-section-title">
          {wording("gallery.statusBadges")}
        </h2>
        <ul className="mt-16 flex flex-wrap gap-12">
          {BADGES.map((badge) => (
            <li key={badge.tone}>
              <StatusBadge tone={badge.tone} label={badge.label} />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
