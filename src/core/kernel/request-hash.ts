// The canonical form of a request, so the same input always hashes the same way whatever the
// key order. A repeated idempotency key with a different hash is a conflict (API §5.7).

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeys);
  }
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortKeys(Reflect.get(value, key))]),
    );
  }
  return value;
}

export async function requestHash(
  scope: string,
  input: unknown,
): Promise<Uint8Array> {
  const bytes = new TextEncoder().encode(`${scope}\n${canonicalJson(input)}`);
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
}
