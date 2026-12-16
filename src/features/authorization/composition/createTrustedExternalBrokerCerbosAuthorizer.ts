import type { AuthorizationDecisionRequest } from '@ankhorage/contracts/authorization';

import type {
  CerbosAuthorizationDecider,
  CerbosVerifiedCaller,
  CreateTrustedExternalBrokerCerbosAuthorizerOptions,
  TrustedExternalBrokerAuthorizationInput,
  TrustedExternalBrokerCerbosAuthorizer,
  TrustedExternalBrokerOperation,
  TrustedExternalBrokerScope,
} from '../../../types/cerbosAuthorization.js';
import { createCerbosAuthorizationDecider } from './createCerbosAuthorizationDecider.js';

const BROKER_ACTION = 'execute';

/***
 * Create the server-only, fail-closed Cerbos authorization port for trusted API broker operations.
 *
 * The host verifies the caller and chooses the PDP transport. Each decision maps the verified
 * principal to the generic Cerbos authorization decision, maps `operationId` to the resource ID,
 * carries app, project, environment, API, endpoint, and operation identities in resource
 * attributes, and requests the fixed `execute` action. Missing scope, caller, transport failure, and malformed PDP responses
 * always deny without exposing policy diagnostics.
 *
 * @security This factory never receives client-selected targets, credentials, or PDP configuration.
 */
export function createTrustedExternalBrokerCerbosAuthorizer(
  options: CreateTrustedExternalBrokerCerbosAuthorizerOptions,
): TrustedExternalBrokerCerbosAuthorizer {
  const decider = createCerbosAuthorizationDecider({ decideAsync: options.decideAsync });
  return {
    authorizeAsync: (input) =>
      authorizeTrustedExternalBrokerOperationAsync(options, decider, input),
  };
}

/** Authorize one complete trusted broker scope and declared operation against the host PDP. */
async function authorizeTrustedExternalBrokerOperationAsync(
  options: CreateTrustedExternalBrokerCerbosAuthorizerOptions,
  decider: CerbosAuthorizationDecider,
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
    const decision = await decider.decideAsync(createAuthorizationRequest(caller, input));
    return decision.effect === 'allow';
  } catch {
    return false;
  }
}

/** Map one verified broker request to the generic authorization request for the execute action. */
function createAuthorizationRequest(
  caller: CerbosVerifiedCaller,
  input: TrustedExternalBrokerAuthorizationInput,
): AuthorizationDecisionRequest {
  return {
    action: BROKER_ACTION,
    principal: { id: caller.id, roles: caller.roles, attributes: caller.attributes },
    resource: {
      kind: 'trusted_external_api_operation',
      id: input.request.operationId,
      attributes: {
        appId: input.context.scope.appId,
        projectId: input.context.scope.projectId,
        environment: input.context.scope.environment,
        apiId: input.request.apiId,
        endpointId: input.request.endpointId,
        operationId: input.request.operationId,
      },
    },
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

/** Identify a non-empty, trimmed identity segment without normalizing it. */
function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
