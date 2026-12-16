import { isSerializableValue } from '@ankhorage/contracts';
import type {
  AuthorizationAttributes,
  AuthorizationDecisionRequest,
} from '@ankhorage/contracts/authorization';

import type {
  CerbosAuthorizationDecider,
  CerbosAuthorizationDecisionRequest,
  CerbosAuthorizationDecisionTransport,
  CerbosDecisionRequest,
  CerbosDecisionTransport,
  CerbosVerifiedCaller,
  CreateTrustedExternalBrokerCerbosAuthorizerOptions,
  TrustedExternalBrokerAuthorizationInput,
  TrustedExternalBrokerCerbosAuthorizer,
  TrustedExternalBrokerOperation,
  TrustedExternalBrokerScope,
} from '../../../types/cerbosAuthorization.js';
import { createCerbosAuthorizationDecider } from './createCerbosAuthorizationDecider.js';

const BROKER_ACTION = 'execute';
const BROKER_RESOURCE_KIND = 'trusted_external_api_operation';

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
  const decider = createCerbosAuthorizationDecider({
    decideAsync: createBrokerTransport(options.decideAsync),
  });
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
    const request = createAuthorizationRequest(caller, input);
    if (request === undefined) return false;
    const decision = await decider.decideAsync(request);
    return decision.effect === 'allow';
  } catch {
    return false;
  }
}

/** Map one verified broker request to the generic authorization request for the execute action. */
function createAuthorizationRequest(
  caller: CerbosVerifiedCaller,
  input: TrustedExternalBrokerAuthorizationInput,
): AuthorizationDecisionRequest | undefined {
  const attributes = caller.attributes ?? {};
  if (!isSerializableAttributes(attributes)) return undefined;
  return {
    action: BROKER_ACTION,
    principal: { id: caller.id, roles: caller.roles, attributes },
    resource: {
      kind: BROKER_RESOURCE_KIND,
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

/**
 * Adapt the host's broker-typed transport to the generic decision transport. The broker only ever
 * produces the fixed broker resource and action with string attributes, so any other shape throws
 * and therefore denies.
 */
function createBrokerTransport(
  decideAsync: CerbosDecisionTransport,
): CerbosAuthorizationDecisionTransport {
  return (request) => {
    const brokerRequest = toBrokerDecisionRequest(request);
    if (brokerRequest === undefined) throw new Error('Unsupported broker decision request.');
    return decideAsync(brokerRequest);
  };
}

/** Narrow a generic Cerbos request to the fixed trusted broker request, or `undefined`. */
function toBrokerDecisionRequest(
  request: CerbosAuthorizationDecisionRequest,
): CerbosDecisionRequest | undefined {
  const { principal, resource, actions } = request;
  const attr = Object.fromEntries(
    Object.entries(resource.attr).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
  if (resource.kind !== BROKER_RESOURCE_KIND || actions[0] !== BROKER_ACTION) return undefined;
  if (Object.keys(attr).length !== Object.keys(resource.attr).length) return undefined;
  return {
    principal,
    resource: { kind: BROKER_RESOURCE_KIND, id: resource.id, attr },
    actions: [BROKER_ACTION],
  };
}

/** Accept caller attributes only when they are a serializable record the decider can forward. */
function isSerializableAttributes(value: unknown): value is AuthorizationAttributes {
  return isSerializableValue(value) && typeof value === 'object' && !Array.isArray(value);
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
