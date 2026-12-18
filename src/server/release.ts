// The release this build runs. next.config.ts sets APP_VERSION from package.json at build time;
// anything else reports "unknown" rather than a guess (PRD §3, principle 5).
export function appVersion(): string {
  return process.env.APP_VERSION ?? "unknown";
}
