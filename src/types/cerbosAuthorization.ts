import type {
  AuthorizationAttributes,
  AuthorizationDecision,
  AuthorizationDecisionRequest,
} from '@ankhorage/contracts/authorization';

/** Describe the verified principal a trusted host may map into a Cerbos request. */
export interface CerbosVerifiedCaller {
  readonly id: string;
  readonly roles?: readonly string[];
  readonly attributes?: Readonly<Record<string, unknown>>;
}

/** Describe the trusted server-side scope attached to one broker invocation. */
export interface TrustedExternalBrokerScope {
  readonly appId: string;
  readonly projectId: string;
  readonly environment: string;
}

/** Describe the only caller-controlled identity fields accepted by the API broker. */
export interface TrustedExternalBrokerOperation {
  readonly apiId: string;
  readonly endpointId: string;
  readonly operationId: string;
}

/** Describe the broker input shape consumed without coupling to the API package. */
export interface TrustedExternalBrokerAuthorizationInput {
  readonly context: {
    readonly caller: unknown;
    readonly scope: TrustedExternalBrokerScope;
  };
  readonly request: TrustedExternalBrokerOperation;
}

/** Describe the Cerbos principal supplied to the host-selected PDP transport. */
export interface CerbosPrincipal {
  readonly id: string;
  readonly roles: readonly string[];
  readonly attr: Readonly<Record<string, unknown>>;
}

/** Describe the deterministic resource used for one trusted external operation decision. */
export interface CerbosResource {
  readonly kind: 'trusted_external_api_operation';
  readonly id: string;
  readonly attr: Readonly<Record<string, string>>;
}

/** Describe the portable Cerbos decision request sent through the host-owned transport. */
export interface CerbosDecisionRequest {
  readonly principal: CerbosPrincipal;
  readonly resource: CerbosResource;
  readonly actions: readonly ['execute'];
}

/** Describe the Cerbos resource of a generic authorization decision with opaque identity. */
export interface CerbosAuthorizationResource {
  readonly kind: string;
  readonly id: string;
  readonly attr: AuthorizationAttributes;
}

/** Describe the portable Cerbos request of a generic authorization decision. */
export interface CerbosAuthorizationDecisionRequest {
  readonly principal: {
    readonly id: string;
    readonly roles: readonly string[];
    readonly attr: AuthorizationAttributes;
  };
  readonly resource: CerbosAuthorizationResource;
  /** Exactly one requested authorization action. */
  readonly actions: readonly [string];
}

/** Describe the resource identity a PDP reports for one decision result. */
export interface CerbosDecisionResultResource {
  readonly kind: string;
  readonly id: string;
}

/** Describe one normalized Cerbos PDP decision result. */
export interface CerbosDecisionResult {
  readonly action: string;
  readonly effect: 'allow' | 'deny';
  /**
   * Resource identity the PDP evaluated. An allow is only accepted when it matches the requested
   * resource; a missing or mismatched identity denies.
   */
  readonly resource?: CerbosDecisionResultResource;
}

/** Describe the normalized response returned by a host-owned Cerbos PDP transport. */
export interface CerbosDecisionResponse {
  readonly results: readonly CerbosDecisionResult[];
}

/** Translate the host's already-authenticated caller into a verified Cerbos principal. */
export type ResolveVerifiedCerbosCaller = (caller: unknown) => CerbosVerifiedCaller | undefined;

/** Invoke a host-configured Cerbos PDP without exposing its configuration to generated code. */
export type CerbosDecisionTransport = (
  request: CerbosDecisionRequest,
) => CerbosDecisionResponse | Promise<CerbosDecisionResponse>;

/** Invoke a host-configured Cerbos PDP for a generic authorization decision. */
export type CerbosAuthorizationDecisionTransport = (
  request: CerbosAuthorizationDecisionRequest,
) => CerbosDecisionResponse | Promise<CerbosDecisionResponse>;

/** Configure the server-only HTTP boundary used to reach a Cerbos PDP. */
export interface CreateCerbosHttpDecisionTransportOptions {
  /** Base URL supplied by the trusted host from its `CERBOS_URL` infrastructure output. */
  readonly cerbosUrl: string;
  /** Optional server-owned fetch implementation for runtimes that do not expose the global API. */
  readonly fetchAsync?: CerbosHttpFetch;
}

/** Describe the minimal server-owned HTTP capability required by the Cerbos transport. */
export type CerbosHttpFetch = (input: string, init: RequestInit) => Promise<Response>;

/** Configure the server-only authorization port supplied to the trusted API broker. */
export interface CreateTrustedExternalBrokerCerbosAuthorizerOptions {
  readonly resolveVerifiedCaller: ResolveVerifiedCerbosCaller;
  readonly decideAsync: CerbosDecisionTransport;
}

/** Describe the fail-closed authorization port directly assignable to the API broker. */
export interface TrustedExternalBrokerCerbosAuthorizer {
  authorizeAsync(input: TrustedExternalBrokerAuthorizationInput): Promise<boolean>;
}

/** Configure the generic server-only Cerbos authorization decision operation. */
export interface CreateCerbosAuthorizationDeciderOptions {
  readonly decideAsync: CerbosAuthorizationDecisionTransport;
}

/** Describe the fail-closed generic authorization decision operation backed by Cerbos. */
export interface CerbosAuthorizationDecider {
  decideAsync(request: AuthorizationDecisionRequest): Promise<AuthorizationDecision>;
}
