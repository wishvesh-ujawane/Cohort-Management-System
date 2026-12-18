import type { z } from "zod";
import type { Actor } from "@/core/kernel/actor";
import type { JsonValue } from "@/core/kernel/request-hash";
import type { KernelStore } from "@/core/ports/kernel-store";

// What an action and a query declare (ARCHITECTURE §5.1, §5.3). Screens, automations and later
// AI and MCP call the same definitions through the same pipeline.

export type RiskClass =
  "read" | "routine_write" | "external_send" | "money" | "publish" | "access";

// A query open to every active staff member, such as system.about (API §11.8).
export const ANY_STAFF = "any_staff";
export type PermissionRequirement = string;

// Inputs and parameters are strict objects: unknown fields are rejected, not ignored (API §5.5).
export type StrictObject = z.ZodObject<z.ZodRawShape, z.core.$strict>;

// Money, publish, access and external sends go through approvals and the send preview, which
// arrive in Phase 0H and Phase 1. Until then only these classes can be defined.
const RUNS_WITHOUT_APPROVAL: ReadonlySet<RiskClass> = new Set([
  "read",
  "routine_write",
]);

export interface ActionOutput<O extends JsonValue> {
  data: O;
  // The record the audit entry is about.
  subject?: { type: string; id: string };
}

export interface ActionDefinition<
  Schema extends StrictObject,
  O extends JsonValue,
  S,
> {
  name: string;
  input: Schema;
  permission: PermissionRequirement;
  riskClass: RiskClass;
  description: string;
  handler: (context: {
    input: z.output<Schema>;
    actor: Actor;
    kernel: KernelStore;
    store: S;
  }) => Promise<ActionOutput<O>>;
}

export interface QueryDefinition<
  Schema extends StrictObject,
  O extends JsonValue,
  S,
> {
  name: string;
  params: Schema;
  permission: PermissionRequirement;
  description: string;
  handler: (context: {
    params: z.output<Schema>;
    actor: Actor;
    store: S;
  }) => Promise<O>;
}

export function defineAction<
  Schema extends StrictObject,
  O extends JsonValue,
  S,
>(definition: ActionDefinition<Schema, O, S>): ActionDefinition<Schema, O, S> {
  if (!RUNS_WITHOUT_APPROVAL.has(definition.riskClass)) {
    throw new Error(
      `${definition.name}: "${definition.riskClass}" actions need approval routing, which is not built yet`,
    );
  }
  return definition;
}

export function defineQuery<
  Schema extends StrictObject,
  O extends JsonValue,
  S,
>(definition: QueryDefinition<Schema, O, S>): QueryDefinition<Schema, O, S> {
  return definition;
}
