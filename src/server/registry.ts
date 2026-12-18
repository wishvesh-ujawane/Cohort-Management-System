import type { QueryDefinition, StrictObject } from "@/core/kernel/definitions";
import {
  runQuery,
  type ActionRequest,
  type ActionResponse,
  type PipelineDeps,
  type QueryRequest,
} from "@/core/kernel/pipeline";
import type { JsonValue } from "@/core/kernel/request-hash";
import { accountGet } from "@/core/modules/access/account";
import { systemAbout } from "@/core/modules/system/about";
import type { ServerStore } from "@/server/pipeline-deps";

// The action and query registry (ARCHITECTURE §10): the internal endpoints dispatch by name, so
// adding an action adds no route. Later the Admin API and MCP tools are generated from it.

type BoundAction = (
  request: ActionRequest,
  deps: PipelineDeps<ServerStore>,
) => Promise<ActionResponse>;
type BoundQuery = (
  request: QueryRequest,
  deps: PipelineDeps<ServerStore>,
) => Promise<JsonValue>;

function bindQuery<Schema extends StrictObject, O extends JsonValue>(
  definition: QueryDefinition<Schema, O, ServerStore>,
): [string, BoundQuery] {
  return [
    definition.name,
    (request, deps) => runQuery(definition, request, deps),
  ];
}

// No actions yet. Staff, role and session actions are access-class and arrive with approval
// routing in Phase 0H, bound the same way as queries:
// [definition.name, (request, deps) => runAction(definition, request, deps)].
const ACTIONS: ReadonlyMap<string, BoundAction> = new Map<
  string,
  BoundAction
>();
const QUERIES: ReadonlyMap<string, BoundQuery> = new Map([
  bindQuery(systemAbout),
  bindQuery(accountGet),
]);
export function findAction(name: string): BoundAction | undefined {
  return ACTIONS.get(name);
}

export function findQuery(name: string): BoundQuery | undefined {
  return QUERIES.get(name);
}
