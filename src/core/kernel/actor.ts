// Who is calling, and through which interface (ARCHITECTURE §5.4). Every audit entry and event
// records both. Automation, public and later AI and MCP actors arrive with their phases.

export type Scope = "own" | "team" | "all";
export type Aal = "aal1" | "aal2";
export type ActorInterface =
  | "screen"
  | "automation"
  | "public_api"
  | "webhook"
  | "worker"
  | "provisioning";

export interface Grant {
  // Null for an unscoped permission.
  scope: Scope | null;
  requiresAal2: boolean;
}

export interface StaffActor {
  kind: "staff";
  orgId: string;
  staffId: string;
  interface: ActorInterface;
  aal: Aal;
  requestId: string;
  // The union of the staff member's roles, loaded from the database on every request,
  // so a removed role or a deactivation takes effect at once (PRD ACC-04).
  grants: ReadonlyMap<string, Grant>;
}

export type Actor = StaffActor;
