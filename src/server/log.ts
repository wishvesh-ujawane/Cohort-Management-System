// Structured, redacted logs (ARCHITECTURE §15.2): request identifier, actor and action name.
// Never message bodies, form answers, contact details, secrets or raw database messages,
// which can contain the values that broke a constraint.

type Level = "info" | "warn" | "error";
type Field = string | number | boolean | null | undefined;

export function logEvent(
  level: Level,
  message: string,
  fields: Record<string, Field> = {},
): void {
  const line = JSON.stringify({
    level,
    message,
    at: new Date().toISOString(),
    ...fields,
  });
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}
