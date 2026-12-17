# @ankhorage/authz-cerbos

## 1.0.0

### Major Changes

- 18b73db: Add `createCerbosAuthorizationDecider`, a generic fail-closed server-side authorization decision operation that adopts the `AuthorizationDecisionRequest` and `AuthorizationDecision` contracts from `@ankhorage/contracts` 29.3.0. Resource kinds, resource identities, attributes, and actions are no longer fixed, optional request context is exposed to policies as the `context` resource attribute, and the trusted external broker authorizer now reuses the same decision implementation. Allow decisions are accepted only when the PDP-reported resource kind and ID match the requested resource. The established trusted broker public types are unchanged; custom decision transports must report the evaluated resource identity (`resource`) on each result, as the HTTP transport does, or the decision denies.

  **Breaking:** custom decision transports whose results omit the evaluated resource identity previously produced allowed decisions and now deny. To adapt, return the PDP-reported `resource: { kind, id }` on each result (as Cerbos reports it in `results[].resource`) and make sure it equals the requested resource kind and ID; never fabricate it. The built-in HTTP transport (`createCerbosHttpDecisionTransport`) now also validates the returned resource kind and ID itself and returns no result, which denies, when an allow carries a missing or mismatched identity.

## 0.2.0

### Minor Changes

- b5807b3: Add Cerbos decision transport and trusted external broker authorization factories.
