import { isSerializableValue, type SerializableValue } from '@ankhorage/contracts';
import type {
  AuthorizationAttributes,
  AuthorizationDecision,
  AuthorizationDecisionRequest,
} from '@ankhorage/contracts/authorization';

import type {
  CerbosAuthorizationDecider,
  CerbosAuthorizationDecisionRequest,
  CreateCerbosAuthorizationDeciderOptions,
} from '../../../types/cerbosAuthorization.js';

/** Resource attribute under which the request context is exposed to Cerbos policies. */
const CONTEXT_ATTRIBUTE = 'context';

const DENY: AuthorizationDecision = { effect: 'deny' };

/***
 * Create the canonical server-only, fail-closed generic authorization decision operation.
 *
 * The host supplies an already verified request and the Cerbos PDP transport. The verified
 * principal, its roles and attributes map to the Cerbos `principal`; the resource kind, identity
 * and attributes map to the Cerbos `resource`; and the requested action becomes the single Cerbos
 * action. Resource kinds and actions are opaque strings, so no application, tenant or CRUD
 * vocabulary is assumed. When a request carries `context`, it is never dropped: it is exposed to
 * policies as the `context` resource attribute (`request.resource.attr.context`). A request whose
 * resource attributes already use that key is ambiguous and denies.
 *
 * Invalid requests, provider failures, and missing, malformed, or mismatched PDP decisions always
 * deny without exposing policy diagnostics.
 *
 * @security The request must come from trusted server code, never directly from a client.
 */
export function createCerbosAuthorizationDecider(
  options: CreateCerbosAuthorizationDeciderOptions,
): CerbosAuthorizationDecider {
  return {
    decideAsync: (request) => decideAuthorizationAsync(options, request),
  };
}

/** Validate, map, and evaluate one request, converting every failure into a deny decision. */
async function decideAuthorizationAsync(
  options: CreateCerbosAuthorizationDeciderOptions,
  request: AuthorizationDecisionRequest,
): Promise<AuthorizationDecision> {
  try {
    const cerbosRequest = createCerbosDecisionRequest(request);
    if (cerbosRequest === undefined) return DENY;
    const response = await options.decideAsync(cerbosRequest);
    return isAllowDecision(response, cerbosRequest) ? { effect: 'allow' } : DENY;
  } catch {
    return DENY;
  }
}

/** Map a valid generic request to a Cerbos request, or `undefined` when it must be denied. */
function createCerbosDecisionRequest(
  request: unknown,
): CerbosAuthorizationDecisionRequest | undefined {
  if (!isRecord(request)) return undefined;
  const { action, principal, resource, context } = request;
  if (!isNonEmptyString(action) || !isRecord(principal) || !isRecord(resource)) return undefined;
  if (!isNonEmptyString(principal.id)) return undefined;
  if (!isNonEmptyString(resource.id) || !isNonEmptyString(resource.kind)) return undefined;
  const roles = principal.roles === undefined ? [] : principal.roles;
  const principalAttr = readAttributes(principal.attributes);
  const resourceAttr = readResourceAttributes(resource.attributes, context);
  if (!isRoleList(roles) || principalAttr === undefined || resourceAttr === undefined) {
    return undefined;
  }
  return {
    principal: { id: principal.id, roles, attr: principalAttr },
    resource: { kind: resource.kind, id: resource.id, attr: resourceAttr },
    actions: [action],
  };
}

/** Merge resource attributes with the optional context without ever discarding or overwriting. */
function readResourceAttributes(
  attributes: unknown,
  context: unknown,
): AuthorizationAttributes | undefined {
  const resourceAttr = readAttributes(attributes);
  if (resourceAttr === undefined) return undefined;
  if (context === undefined) return resourceAttr;
  const contextAttr = readAttributes(context);
  if (contextAttr === undefined || CONTEXT_ATTRIBUTE in resourceAttr) return undefined;
  return { ...resourceAttr, [CONTEXT_ATTRIBUTE]: contextAttr };
}

/** Accept absent attributes as empty and otherwise only a serializable plain record. */
function readAttributes(value: unknown): AuthorizationAttributes | undefined {
  if (value === undefined) return {};
  return isPlainSerializableRecord(value) ? value : undefined;
}

/** Accept only a list of non-empty role names. */
function isRoleList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every(isNonEmptyString);
}

/**
 * Allow only one exact PDP result that answers the requested action with an allow effect for the
 * requested resource. A missing or mismatched resource kind or ID denies.
 */
function isAllowDecision(response: unknown, request: CerbosAuthorizationDecisionRequest): boolean {
  if (!isPlainSerializableRecord(response) || !Array.isArray(response.results)) return false;
  const results: readonly unknown[] = response.results;
  if (results.length !== 1) return false;
  const [result] = results;
  return (
    isPlainSerializableRecord(result) &&
    result.action === request.actions[0] &&
    result.effect === 'allow' &&
    isSameResource(result.resource, request.resource)
  );
}

/** Require the PDP-reported resource identity to equal the requested resource exactly. */
function isSameResource(reported: unknown, requested: { kind: string; id: string }): boolean {
  return isRecord(reported) && reported.kind === requested.kind && reported.id === requested.id;
}

/** Narrow untrusted values to serializable records, rejecting arrays and non-serializable data. */
function isPlainSerializableRecord(
  value: unknown,
): value is Readonly<Record<string, SerializableValue>> {
  return isSerializableValue(value) && isRecord(value);
}

/** Narrow untrusted values to non-array objects. */
function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Identify a non-empty, trimmed identity segment without normalizing it. */
function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
