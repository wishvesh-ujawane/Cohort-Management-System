import { IconAlertTriangle, IconCheck } from "@tabler/icons-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { wording, type WordingKey } from "@/core/wording/catalogue";
import { isDevSignInEnabled } from "@/server/auth/dev-session";
import {
  safeNextPath,
  SIGN_IN_ERRORS,
  type SignInError,
} from "@/server/auth/sign-in-flow";
import { resolvePageActor } from "@/server/session";
import { Button } from "@/ui/components/button";
import { TextField } from "@/ui/components/text-field";

export const metadata: Metadata = {
  title: wording("signIn.title"),
  robots: { index: false, follow: false },
};

const ERROR_WORDING: Record<SignInError, WordingKey> = {
  no_access: "signIn.error.noAccess",
  rate_limited: "signIn.error.rateLimited",
  unavailable: "signIn.error.unavailable",
  failed: "signIn.error.failed",
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function isSignedIn(): Promise<boolean> {
  try {
    return (await resolvePageActor()) !== null;
  } catch {
    return false;
  }
}

// Invitation only: there is no registration (PRD ACC-01). Hosted deployments sign in with Google;
// development and test show the development sign-in instead (ARCHITECTURE §9.1).
export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const query = await searchParams;
  const next = safeNextPath(first(query.next));
  const error = SIGN_IN_ERRORS.find((code) => code === first(query.error));
  const signedOut = first(query.notice) === "signed_out";

  if (!error && (await isSignedIn())) {
    redirect(next);
  }

  return (
    <main className="mx-auto max-w-form px-16 py-48">
      <h1 className="text-page-title">{wording("signIn.title")}</h1>

      {error ? (
        <p
          role="alert"
          data-testid="sign-in-error"
          className="mt-16 flex gap-8 rounded-sm border border-status-failed-border bg-status-failed-bg px-12 py-8 text-status-failed-fg"
        >
          <IconAlertTriangle
            aria-hidden="true"
            stroke={1.5}
            className="mt-2 size-icon-dense shrink-0"
          />
          {wording(ERROR_WORDING[error])}
        </p>
      ) : null}
      {signedOut && !error ? (
        <p
          role="status"
          data-testid="sign-in-notice"
          className="mt-16 flex gap-8 rounded-sm border border-status-confirmed-border bg-status-confirmed-bg px-12 py-8 text-status-confirmed-fg"
        >
          <IconCheck
            aria-hidden="true"
            stroke={1.5}
            className="mt-2 size-icon-dense shrink-0"
          />
          {wording("signIn.notice.signedOut")}
        </p>
      ) : null}

      {isDevSignInEnabled() ? (
        <section aria-labelledby="dev-sign-in-title" className="mt-24">
          <h2 id="dev-sign-in-title" className="text-section-title">
            {wording("signIn.devTitle")}
          </h2>
          <p className="mt-8 text-text-secondary">
            {wording("signIn.devIntro")}
          </p>
          <form
            method="post"
            action="/auth/dev-sign-in"
            className="mt-16 grid gap-16"
          >
            <TextField
              id="dev-sign-in-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              label={wording("signIn.devEmail")}
              testId="dev-sign-in-email"
            />
            <input type="hidden" name="next" value={next} />
            <div className="flex flex-wrap gap-12">
              <Button
                type="submit"
                name="aal"
                value="aal1"
                variant="primary"
                testId="dev-sign-in-submit"
              >
                {wording("signIn.devSubmit")}
              </Button>
              <Button
                type="submit"
                name="aal"
                value="aal2"
                testId="dev-sign-in-submit-second-factor"
              >
                {wording("signIn.devSubmitSecondFactor")}
              </Button>
            </div>
          </form>
        </section>
      ) : (
        <form
          method="get"
          action="/auth/sign-in"
          className="mt-24 grid justify-items-start gap-16"
        >
          <p className="text-text-secondary">{wording("signIn.intro")}</p>
          <input type="hidden" name="next" value={next} />
          <Button
            type="submit"
            variant="primary"
            size="lg"
            testId="sign-in-google"
          >
            {wording("signIn.google")}
          </Button>
        </form>
      )}
    </main>
  );
}
