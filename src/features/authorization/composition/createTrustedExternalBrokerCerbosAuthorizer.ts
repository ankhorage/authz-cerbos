import { isSerializableValue, type SerializableValue } from '@ankhorage/contracts';

import type {
  CerbosDecisionRequest,
  CerbosDecisionResponse,
  CerbosVerifiedCaller,
  CreateTrustedExternalBrokerCerbosAuthorizerOptions,
  TrustedExternalBrokerAuthorizationInput,
  TrustedExternalBrokerCerbosAuthorizer,
  TrustedExternalBrokerOperation,
  TrustedExternalBrokerScope,
} from '../../../types/cerbosAuthorization.js';

const CERBOS_ACTION = 'execute' as const;

/***
 * Create the server-only, fail-closed Cerbos authorization port for trusted API broker operations.
 *
 * The host verifies the caller and chooses the PDP transport. Each decision maps the verified
 * principal to Cerbos `principal`, maps `operationId` to the resource ID, carries app, project,
 * environment, API, endpoint, and operation identities in resource attributes, and requests the
 * fixed `execute` action. Missing scope, caller, transport failure, and malformed PDP responses
 * always deny without exposing policy diagnostics.
 *
 * @security This factory never receives client-selected targets, credentials, or PDP configuration.
 */
export function createTrustedExternalBrokerCerbosAuthorizer(
  options: CreateTrustedExternalBrokerCerbosAuthorizerOptions,
): TrustedExternalBrokerCerbosAuthorizer {
  return {
    authorizeAsync: (input) => authorizeTrustedExternalBrokerOperationAsync(options, input),
  };
}

/** Authorize one complete trusted broker scope and declared operation against the host PDP. */
async function authorizeTrustedExternalBrokerOperationAsync(
  options: CreateTrustedExternalBrokerCerbosAuthorizerOptions,
  input: TrustedExternalBrokerAuthorizationInput,
): Promise<boolean> {
  try {
    const caller = options.resolveVerifiedCaller(input.context.caller);
    if (
      !isCompleteScope(input.context.scope) ||
      !isCompleteOperation(input.request) ||
      !isVerifiedCaller(caller)
    ) {
      return false;
    }
    const decision = await options.decideAsync(createCerbosDecisionRequest(caller, input));
    return isAllowDecision(decision);
  } catch {
    return false;
  }
}

/** Map one verified broker request to the stable Cerbos principal, resource, and execute action. */
function createCerbosDecisionRequest(
  caller: CerbosVerifiedCaller,
  input: TrustedExternalBrokerAuthorizationInput,
): CerbosDecisionRequest {
  return {
    principal: {
      id: caller.id,
      roles: caller.roles ?? [],
      attr: caller.attributes ?? {},
    },
    resource: {
      kind: 'trusted_external_api_operation',
      id: input.request.operationId,
      attr: {
        appId: input.context.scope.appId,
        projectId: input.context.scope.projectId,
        environment: input.context.scope.environment,
        apiId: input.request.apiId,
        endpointId: input.request.endpointId,
        operationId: input.request.operationId,
      },
    },
    actions: [CERBOS_ACTION],
  };
}

/** Require every server-owned scope field before querying the PDP. */
function isCompleteScope(scope: TrustedExternalBrokerScope): boolean {
  return [scope.appId, scope.projectId, scope.environment].every(isNonEmptyString);
}

/** Reject partial or absent operation identity before PDP work. */
function isCompleteOperation(operation: TrustedExternalBrokerOperation): boolean {
  return [operation.apiId, operation.endpointId, operation.operationId].every(isNonEmptyString);
}

/** Accept only a host-resolved caller with a non-empty principal identity. */
function isVerifiedCaller(
  caller: CerbosVerifiedCaller | undefined,
): caller is CerbosVerifiedCaller {
  return caller !== undefined && isNonEmptyString(caller.id);
}

/** Treat missing, unexpected, or indeterminate PDP output as a deny decision. */
function isAllowDecision(response: CerbosDecisionResponse): boolean {
  const result = readSingleCerbosResult(response);
  return result?.action === CERBOS_ACTION && result.effect === 'allow';
}

/** Validate the one exact PDP result required for the fixed execute action. */
function readSingleCerbosResult(
  response: unknown,
): { readonly action: string; readonly effect: string } | undefined {
  if (!hasCerbosDecisionResults(response)) {
    return undefined;
  }
  const results: readonly unknown[] = response.results;
  if (results.length !== 1) return undefined;
  const [result] = results;
  return hasCerbosDecisionResult(result)
    ? { action: result.action, effect: result.effect }
    : undefined;
}

/** Narrow untrusted PDP output only to the response envelope this decision port understands. */
function hasCerbosDecisionResults(
  value: unknown,
): value is { readonly results: readonly unknown[] } {
  return isPlainSerializableRecord(value) && Array.isArray(value.results);
}

/** Narrow one untrusted PDP result only to the action and effect needed for a deny-safe decision. */
function hasCerbosDecisionResult(
  value: unknown,
): value is { readonly action: string; readonly effect: string } {
  return (
    isPlainSerializableRecord(value) &&
    typeof value.action === 'string' &&
    typeof value.effect === 'string'
  );
}

/** Narrow untrusted PDP structures to records after rejecting non-serializable and array values. */
function isPlainSerializableRecord(
  value: unknown,
): value is Readonly<Record<string, SerializableValue>> {
  return (
    isSerializableValue(value) &&
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

/** Identify a non-empty, trimmed identity segment without normalizing it. */
function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
