---
'@ankhorage/authz-cerbos': minor
---

Add `createCerbosAuthorizationDecider`, a generic fail-closed server-side authorization decision operation that adopts the `AuthorizationDecisionRequest` and `AuthorizationDecision` contracts from `@ankhorage/contracts` 29.3.0. Resource kinds, resource identities, attributes, and actions are no longer fixed, optional request context is exposed to policies as the `context` resource attribute, and the trusted external broker authorizer now reuses the same decision implementation.
