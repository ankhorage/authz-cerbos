import type {
  CerbosAuthorizationDecisionRequest,
  CerbosAuthorizationDecisionTransport,
  CerbosDecisionRequest,
  CerbosDecisionResponse,
  CerbosDecisionResultResource,
  CerbosDecisionTransport,
  CreateCerbosHttpDecisionTransportOptions,
} from '../../../types/cerbosAuthorization.js';

/***
 * Create a server-only Cerbos resource-check transport from a trusted `CERBOS_URL` output.
 *
 * Invalid configuration, transport failures, unexpected HTTP responses, and malformed PDP output
 * return an empty decision set so the consuming authorizer denies the request. Generated clients
 * never receive the Cerbos URL or any PDP response.
 *
 * @security The URL is accepted only at host composition; this adapter normalizes failures to deny-safe output.
 */
export function createCerbosHttpDecisionTransport(
  options: CreateCerbosHttpDecisionTransportOptions,
): CerbosDecisionTransport & CerbosAuthorizationDecisionTransport {
  const endpoint = createResourceCheckUrl(options.cerbosUrl);
  const fetchAsync: CerbosDecisionTransportFetch = options.fetchAsync ?? globalThis.fetch;
  return async (request: CerbosDecisionRequest | CerbosAuthorizationDecisionRequest) => {
    if (endpoint === undefined) return { results: [] };
    try {
      const response = await fetchAsync(endpoint, createRequestInit(request));
      if (!response.ok) return { results: [] };
      return normalizeCerbosResponse(await response.json(), request);
    } catch {
      return { results: [] };
    }
  };
}

/** Construct only the Cerbos PDP resource-check endpoint from a valid absolute service URL. */
function createResourceCheckUrl(cerbosUrl: string): string | undefined {
  try {
    const url = new URL(cerbosUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    return new URL('api/check/resources', `${url.toString().replace(/\/$/, '')}/`).toString();
  } catch {
    return undefined;
  }
}

/** Serialize exactly one requested-action request using Cerbos's resource-check schema. */
function createRequestInit(
  request: CerbosDecisionRequest | CerbosAuthorizationDecisionRequest,
): RequestInit {
  return {
    body: JSON.stringify({
      principal: request.principal,
      resources: [{ resource: request.resource, actions: request.actions }],
    }),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  };
}

/**
 * Convert a Cerbos HTTP resource-check response into the package's narrow decision port.
 *
 * An allow is surfaced only when the PDP-reported resource kind and ID equal the requested
 * resource; an allow with a missing or mismatched identity yields an empty (deny-safe) result.
 */
function normalizeCerbosResponse(
  value: unknown,
  request: CerbosDecisionRequest | CerbosAuthorizationDecisionRequest,
): CerbosDecisionResponse {
  const [action] = request.actions;
  const result = readSingleResult(value);
  const effect = result === undefined ? undefined : readActionEffect(result, action);
  if (result === undefined || effect === undefined) return { results: [] };
  const resource = readResourceIdentity(result.resource);
  if (effect === 'deny') {
    return {
      results: [resource === undefined ? { action, effect } : { action, effect, resource }],
    };
  }
  if (resource === undefined || !isRequestedResource(resource, request.resource)) {
    return { results: [] };
  }
  return { results: [{ action, effect, resource }] };
}

/** Compare the PDP-reported resource identity with the requested resource exactly. */
function isRequestedResource(
  reported: CerbosDecisionResultResource,
  requested: { readonly kind: string; readonly id: string },
): boolean {
  return reported.kind === requested.kind && reported.id === requested.id;
}

/** Read the sole resource result of a Cerbos resource-check response. */
function readSingleResult(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (!isRecord(value) || !isSingleItemArray(value.results)) return undefined;
  const [result] = value.results;
  return isRecord(result) ? result : undefined;
}

/** Read only the requested action's effect from a resource result. */
function readActionEffect(
  result: Readonly<Record<string, unknown>>,
  action: string,
): 'allow' | 'deny' | undefined {
  if (!isRecord(result.actions)) return undefined;
  const effect = new Map(Object.entries(result.actions)).get(action);
  return effect === 'EFFECT_ALLOW' ? 'allow' : effect === 'EFFECT_DENY' ? 'deny' : undefined;
}

/** Surface the evaluated resource kind and ID only when both are strings. */
function readResourceIdentity(value: unknown): CerbosDecisionResultResource | undefined {
  if (!isRecord(value)) return undefined;
  const { kind, id } = value;
  return typeof kind === 'string' && typeof id === 'string' ? { kind, id } : undefined;
}

/** Narrow an external JSON array to its sole untrusted item without allowing `any` to escape. */
function isSingleItemArray(value: unknown): value is readonly [unknown] {
  return Array.isArray(value) && value.length === 1;
}

/** Narrow external JSON only to non-array records required by the Cerbos envelope. */
function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

type CerbosDecisionTransportFetch = (input: string, init: RequestInit) => Promise<Response>;
