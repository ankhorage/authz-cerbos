# Public API

## CerbosAuthorizationDecider

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:140:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| decideAsync | method | `(request: AuthorizationDecisionRequest) => Promise<AuthorizationDecision>` | yes |  |

## CerbosAuthorizationDecisionRequest

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:66:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| actions | property | `readonly [string]` | yes |  |
| principal | property | `{ readonly id: string; readonly roles: readonly string[]; readonly attr: AuthorizationAttributes; }` | yes |  |
| resource | property | `CerbosAuthorizationResource` | yes |  |

## CerbosAuthorizationDecisionTransport

Kind: `unknown`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:108:1`

## CerbosAuthorizationResource

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:59:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| attr | property | `Readonly<Record<string, import("@ankhorage/contracts").SerializableValue>>` | yes |  |
| id | property | `string` | yes |  |
| kind | property | `string` | yes |  |

## CerbosDecisionRequest

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:52:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| actions | property | `readonly ["execute"]` | yes |  |
| principal | property | `CerbosPrincipal` | yes |  |
| resource | property | `CerbosResource` | yes |  |

## CerbosDecisionResponse

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:95:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| results | property | `readonly CerbosDecisionResult[]` | yes |  |

## CerbosDecisionResult

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:84:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| action | property | `string` | yes |  |
| effect | property | `"allow" \| "deny"` | yes |  |
| resource | property | `CerbosDecisionResultResource \| undefined` | no |  |

## CerbosDecisionResultResource

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:78:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| id | property | `string` | yes |  |
| kind | property | `string` | yes |  |

## CerbosDecisionTransport

Kind: `unknown`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:103:1`

## CerbosHttpFetch

Kind: `unknown`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:121:1`

## CerbosPrincipal

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:38:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| attr | property | `Readonly<Record<string, unknown>>` | yes |  |
| id | property | `string` | yes |  |
| roles | property | `readonly string[]` | yes |  |

## CerbosResource

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:45:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| attr | property | `Readonly<Record<string, string>>` | yes |  |
| id | property | `string` | yes |  |
| kind | property | `"trusted_external_api_operation"` | yes |  |

## CerbosVerifiedCaller

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:8:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| attributes | property | `Readonly<Record<string, unknown>> \| undefined` | no |  |
| id | property | `string` | yes |  |
| roles | property | `readonly string[] \| undefined` | no |  |

## createCerbosAuthorizationDecider

Kind: `function`
Module: `src/features/authorization/composition/createCerbosAuthorizationDecider.ts`
Source: `src/features/authorization/composition/createCerbosAuthorizationDecider.ts:35:1`

Create the canonical server-only, fail-closed generic authorization decision operation.

The host supplies an already verified request and the Cerbos PDP transport. The verified
principal, its roles and attributes map to the Cerbos `principal`; the resource kind, identity
and attributes map to the Cerbos `resource`; and the requested action becomes the single Cerbos
action. Resource kinds and actions are opaque strings, so no application, tenant or CRUD
vocabulary is assumed. When a request carries `context`, it is never dropped: it is exposed to
policies as the `context` resource attribute (`request.resource.attr.context`). A request whose
resource attributes already use that key is ambiguous and denies.

Invalid requests, provider failures, and missing, malformed, or mismatched PDP decisions always
deny without exposing policy diagnostics.

@security The request must come from trusted server code, never directly from a client.

### Signatures

- `(options: CreateCerbosAuthorizationDeciderOptions) => CerbosAuthorizationDecider`
  - options: `CreateCerbosAuthorizationDeciderOptions`
  - returns: `CerbosAuthorizationDecider`

## CreateCerbosAuthorizationDeciderOptions

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:135:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| decideAsync | property | `CerbosAuthorizationDecisionTransport` | yes |  |

## createCerbosHttpDecisionTransport

Kind: `function`
Module: `src/features/authorization/composition/createCerbosHttpDecisionTransport.ts`
Source: `src/features/authorization/composition/createCerbosHttpDecisionTransport.ts:20:1`

Create a server-only Cerbos resource-check transport from a trusted `CERBOS_URL` output.

Invalid configuration, transport failures, unexpected HTTP responses, and malformed PDP output
return an empty decision set so the consuming authorizer denies the request. Generated clients
never receive the Cerbos URL or any PDP response.

@security The URL is accepted only at host composition; this adapter normalizes failures to deny-safe output.

### Signatures

- `(options: CreateCerbosHttpDecisionTransportOptions) => CerbosDecisionTransport & CerbosAuthorizationDecisionTransport`
  - options: `CreateCerbosHttpDecisionTransportOptions`
  - returns: `CerbosDecisionTransport & CerbosAuthorizationDecisionTransport`

## CreateCerbosHttpDecisionTransportOptions

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:113:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| cerbosUrl | property | `string` | yes |  |
| fetchAsync | property | `CerbosHttpFetch \| undefined` | no |  |

## createTrustedExternalBrokerCerbosAuthorizer

Kind: `function`
Module: `src/features/authorization/composition/createTrustedExternalBrokerCerbosAuthorizer.ts`
Source: `src/features/authorization/composition/createTrustedExternalBrokerCerbosAuthorizer.ts:36:1`

Create the server-only, fail-closed Cerbos authorization port for trusted API broker operations.

The host verifies the caller and chooses the PDP transport. Each decision maps the verified
principal to the generic Cerbos authorization decision, maps `operationId` to the resource ID,
carries app, project, environment, API, endpoint, and operation identities in resource
attributes, and requests the fixed `execute` action. Missing scope, caller, transport failure, and malformed PDP responses
always deny without exposing policy diagnostics.

@security This factory never receives client-selected targets, credentials, or PDP configuration.

### Signatures

- `(options: CreateTrustedExternalBrokerCerbosAuthorizerOptions) => TrustedExternalBrokerCerbosAuthorizer`
  - options: `CreateTrustedExternalBrokerCerbosAuthorizerOptions`
  - returns: `TrustedExternalBrokerCerbosAuthorizer`

## CreateTrustedExternalBrokerCerbosAuthorizerOptions

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:124:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| decideAsync | property | `CerbosDecisionTransport` | yes |  |
| resolveVerifiedCaller | property | `ResolveVerifiedCerbosCaller` | yes |  |

## ResolveVerifiedCerbosCaller

Kind: `unknown`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:100:1`

## TrustedExternalBrokerAuthorizationInput

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:29:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| context | property | `{ readonly caller: unknown; readonly scope: TrustedExternalBrokerScope; }` | yes |  |
| request | property | `TrustedExternalBrokerOperation` | yes |  |

## TrustedExternalBrokerCerbosAuthorizer

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:130:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| authorizeAsync | method | `(input: TrustedExternalBrokerAuthorizationInput) => Promise<boolean>` | yes |  |

## TrustedExternalBrokerOperation

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:22:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| apiId | property | `string` | yes |  |
| endpointId | property | `string` | yes |  |
| operationId | property | `string` | yes |  |

## TrustedExternalBrokerScope

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:15:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| appId | property | `string` | yes |  |
| environment | property | `string` | yes |  |
| projectId | property | `string` | yes |  |
