import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { wording } from "@/core/wording/catalogue";
import { loadAccount } from "@/server/page-queries";
import { resolvePageActor } from "@/server/session";
import { Button } from "@/ui/components/button";

export const metadata: Metadata = {
  title: wording("account.title"),
  robots: { index: false, follow: false },
};

// The signed-in staff member's own account. Signed-out visitors are sent to sign in and brought
// back here afterwards.
export default async function AccountPage() {
  const actor = await resolvePageActor();
  if (!actor) {
    redirect(`/sign-in?next=${encodeURIComponent("/account")}`);
  }
  const account = await loadAccount(actor);

  return (
    <main className="mx-auto max-w-form px-16 py-48">
      <h1 className="text-page-title">{wording("account.title")}</h1>
      <dl className="mt-24 grid gap-16">
        <div className="grid gap-4">
          <dt className="text-label">{wording("account.name")}</dt>
          <dd data-testid="account-name">{account.displayName}</dd>
        </div>
        <div className="grid gap-4">
          <dt className="text-label">{wording("account.email")}</dt>
          <dd data-testid="account-email">{account.email}</dd>
        </div>
        <div className="grid gap-4">
          <dt className="text-label">{wording("account.secondFactor")}</dt>
          <dd data-testid="account-second-factor">
            {wording(
              account.assuranceLevel === "aal2"
                ? "account.secondFactor.done"
                : "account.secondFactor.notDone",
            )}
          </dd>
        </div>
      </dl>
      <form method="post" action="/auth/sign-out" className="mt-32">
        <Button type="submit" testId="account-sign-out">
          {wording("account.signOut")}
        </Button>
      </form>
    </main>
  );
}
