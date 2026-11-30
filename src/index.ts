/** Public Cerbos authorization adapter package boundary. */
export { createCerbosHttpDecisionTransport } from './features/authorization/composition/createCerbosHttpDecisionTransport.js';
export { createTrustedExternalBrokerCerbosAuthorizer } from './features/authorization/composition/createTrustedExternalBrokerCerbosAuthorizer.js';
export type {
  CerbosDecisionRequest,
  CerbosDecisionResponse,
  CerbosDecisionResult,
  CerbosDecisionTransport,
  CerbosHttpFetch,
  CerbosPrincipal,
  CerbosResource,
  CerbosVerifiedCaller,
  CreateCerbosHttpDecisionTransportOptions,
  CreateTrustedExternalBrokerCerbosAuthorizerOptions,
  ResolveVerifiedCerbosCaller,
  TrustedExternalBrokerAuthorizationInput,
  TrustedExternalBrokerCerbosAuthorizer,
  TrustedExternalBrokerOperation,
  TrustedExternalBrokerScope,
} from './types/cerbosAuthorization.js';
