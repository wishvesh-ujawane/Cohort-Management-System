// The single source of visible text (DESIGN §7.1). Business terms that a deployment can relabel
// will be resolved from settings at request time; none are used yet.
const CATALOGUE = {
  "page.notFound.title": "Page not found",
  "page.notFound.body": "The address may be wrong, or the page may have moved.",

  "gallery.title": "Component gallery",
  "gallery.intro":
    "Every shared component in every state. This page does not exist in production.",
  "gallery.buttons": "Buttons",
  "gallery.statusBadges": "Status badges",
  "gallery.primary": "Primary",
  "gallery.secondary": "Secondary",
  "gallery.disabled": "Disabled",
  "gallery.disabledReason": "Disabled buttons state why next to the button.",
  "gallery.sampleAction": "Save changes",
  "gallery.textFields": "Text fields",
  "gallery.fieldLabel": "Work email",
  "gallery.fieldHint": "The address your invitation was sent to.",
  "gallery.fieldError":
    "Enter an email address in the format name@example.com.",
  "gallery.fieldReadOnly": "Read-only",

  "signIn.title": "Sign in",
  "signIn.intro": "Use the Google account your invitation was sent to.",
  "signIn.google": "Continue with Google",
  "signIn.devTitle": "Development sign-in",
  "signIn.devIntro":
    "This form exists only in development and test. Enter the email of an active staff member, or of an open invitation, in the local database.",
  "signIn.devEmail": "Email",
  "signIn.devSubmit": "Sign in",
  "signIn.devSubmitSecondFactor": "Sign in with the second step completed",
  "signIn.error.noAccess":
    "This account has no access. Ask an owner to invite you, then sign in with the invited account.",
  "signIn.error.rateLimited":
    "Too many sign-in attempts. Wait 15 minutes, then try again.",
  "signIn.error.unavailable":
    "Sign-in is unavailable right now. Try again shortly.",
  "signIn.error.failed": "Sign-in did not complete. Start again.",
  "signIn.notice.signedOut": "You have signed out.",

  "account.title": "Your account",
  "account.name": "Name",
  "account.email": "Email",
  "account.secondFactor": "Second sign-in step",
  "account.secondFactor.done": "Completed in this session",
  "account.secondFactor.notDone": "Not completed in this session",
  "account.signOut": "Sign out",

  "status.draft": "Draft",
  "status.scheduled": "Scheduled",
  "status.delivered": "Delivered",
  "status.overdue": "Overdue",
  "status.failed": "Failed",
  "status.unknown": "Unknown",

  "error.validationFailed":
    "Some details need correcting. Check the highlighted fields.",
  "error.notFound":
    "This record does not exist, or you do not have access to it.",
  "error.notPermitted":
    "You do not have permission to do this. Ask an owner for access.",
  "error.secondFactorRequired":
    "Confirm it is you with your second sign-in step, then try again.",
  "error.conflict":
    "This record has changed or already exists. Review it, then try again.",
  "error.idempotencyConflict":
    "This request was already used for a different change. Start again.",
  "error.clientOutdated":
    "A newer version is available. Reload the page to continue.",
  "error.blocked": "A rule stopped this. The reason is shown with it.",
  "error.rateLimited": "Too many requests. Try again shortly.",
  "error.providerFailed":
    "The connected service reported a problem. Its message is shown with it.",
  "error.unavailable":
    "The service is unavailable right now. Try again shortly.",
  "error.unauthenticated": "Your session has ended. Sign in again.",
  "error.payloadTooLarge":
    "This is too large to send. Make it smaller, then try again.",
  "error.unexpected":
    "Something went wrong. Quote the reference if you contact support.",
} as const;

export type WordingKey = keyof typeof CATALOGUE;

export function wording(key: WordingKey): string {
  return CATALOGUE[key];
}
