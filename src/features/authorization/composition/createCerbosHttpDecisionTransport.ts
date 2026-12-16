import type {
  CerbosDecisionRequest,
  CerbosDecisionResponse,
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
): CerbosDecisionTransport {
  const endpoint = createResourceCheckUrl(options.cerbosUrl);
  const fetchAsync: CerbosDecisionTransportFetch = options.fetchAsync ?? globalThis.fetch;
  return async (request) => {
    if (endpoint === undefined) return { results: [] };
    try {
      const response = await fetchAsync(endpoint, createRequestInit(request));
      if (!response.ok) return { results: [] };
      return normalizeCerbosResponse(await response.json(), request.actions[0]);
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
function createRequestInit(request: CerbosDecisionRequest): RequestInit {
  return {
    body: JSON.stringify({
      principal: request.principal,
      resources: [{ resource: request.resource, actions: request.actions }],
    }),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  };
}

/** Convert a Cerbos HTTP resource-check response into the package's narrow decision port. */
function normalizeCerbosResponse(value: unknown, action: string): CerbosDecisionResponse {
  const effect = readActionEffect(value, action);
  return effect === undefined ? { results: [] } : { results: [{ action, effect }] };
}

/** Read only the requested action's effect from the first resource result. */
function readActionEffect(value: unknown, action: string): 'allow' | 'deny' | undefined {
  if (!isRecord(value) || !isSingleItemArray(value.results)) {
    return undefined;
  }
  const [result] = value.results;
  if (!isRecord(result) || !isRecord(result.actions)) return undefined;
  const effect = new Map(Object.entries(result.actions)).get(action);
  return effect === 'EFFECT_ALLOW' ? 'allow' : effect === 'EFFECT_DENY' ? 'deny' : undefined;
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
