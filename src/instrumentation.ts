// Runs once when the server starts (ARCHITECTURE §14.3). The check is Node-only, so it is
// imported only in the Node.js runtime.
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { checkEnvironmentOrExit } = await import("@/server/start-up");
    checkEnvironmentOrExit();
  }
}
