import { EnvError, getEnv } from "@/server/env";

// Next.js only logs a failing instrumentation hook and keeps serving, so exit here instead:
// a missing or malformed variable must stop the application (ARCHITECTURE §14.3).
export function checkEnvironmentOrExit(): void {
  try {
    getEnv();
  } catch (error) {
    if (error instanceof EnvError) {
      console.error(error.message);
      process.exit(1);
    }
    throw error;
  }
}
