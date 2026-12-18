import { z } from "zod";

const APP_ENVS = [
  "development",
  "test",
  "preview",
  "demo",
  "production",
] as const;
const LOCAL_ENVS: ReadonlySet<string> = new Set(["development", "test"]);

// Required on every hosted deployment. Locally each has a stand-in (ARCHITECTURE §14.4),
// wired in by the phase that first uses it.
const HOSTED_ONLY_REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "WORKER_SECRET",
  "FIELD_ENCRYPTION_KEYS",
] as const;

const blankToUndefined = (value: unknown) => (value === "" ? undefined : value);
const optionalText = z.preprocess(
  blankToUndefined,
  z.string().min(1).optional(),
);
const optionalUrl = z.preprocess(blankToUndefined, z.url().optional());
const optionalSecret = z.preprocess(
  blankToUndefined,
  z.string().min(32).optional(),
);

const envSchema = z
  .object({
    APP_ENV: z.enum(APP_ENVS),
    APP_BASE_URL: z.url(),
    PAGES_BASE_URL: z.url(),
    // The local PGlite socket server in development and test (ARCHITECTURE §14.4).
    DATABASE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_URL: optionalUrl,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: optionalText,
    SUPABASE_SECRET_KEY: optionalText,
    WORKER_SECRET: optionalSecret,
    FIELD_ENCRYPTION_KEYS: optionalText,
    // Any random value of 32 or more characters locally; never a shared or committed one.
    LOOKUP_HASH_KEY: z.string().min(32),
    OUTBOUND_ALLOWLIST: optionalText,
    TURNSTILE_SITE_KEY: optionalText,
    TURNSTILE_SECRET_KEY: optionalText,
    VAPID_PUBLIC_KEY: optionalText,
    VAPID_PRIVATE_KEY: optionalText,
    SENTRY_DSN: optionalUrl,
    // Set by Vercel on every hosted deployment.
    VERCEL: z.preprocess(blankToUndefined, z.string().optional()),
  })
  .superRefine((env, ctx) => {
    const isHosted = env.VERCEL !== undefined;
    if (isHosted && LOCAL_ENVS.has(env.APP_ENV)) {
      ctx.addIssue({
        code: "custom",
        path: ["APP_ENV"],
        message: `"${env.APP_ENV}" is not allowed on a hosted deployment`,
      });
    }
    if (!LOCAL_ENVS.has(env.APP_ENV)) {
      for (const name of HOSTED_ONLY_REQUIRED) {
        if (env[name] === undefined) {
          ctx.addIssue({
            code: "custom",
            path: [name],
            message: `required when APP_ENV is "${env.APP_ENV}"`,
          });
        }
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export class EnvError extends Error {
  override name = "EnvError";
}

// The message names each variable and the problem, never its value.
export function readEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) {
    return result.data;
  }
  const problems = result.error.issues.map(
    (issue) => `  ${issue.path.join(".")}: ${issue.message}`,
  );
  throw new EnvError(
    `Invalid environment configuration:\n${problems.join("\n")}`,
  );
}

let cached: Env | undefined;

export function getEnv(): Env {
  cached ??= readEnv(process.env);
  return cached;
}
