# Public API

## CerbosDecisionRequest

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:46:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| actions | property | `readonly ["execute"]` | yes |  |
| principal | property | `CerbosPrincipal` | yes |  |
| resource | property | `CerbosResource` | yes |  |

## CerbosDecisionResponse

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:59:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| results | property | `readonly CerbosDecisionResult[]` | yes |  |

## CerbosDecisionResult

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:53:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| action | property | `string` | yes |  |
| effect | property | `"allow" \| "deny"` | yes |  |

## CerbosDecisionTransport

Kind: `unknown`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:67:1`

## CerbosHttpFetch

Kind: `unknown`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:80:1`

## CerbosPrincipal

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:32:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| attr | property | `Readonly<Record<string, unknown>>` | yes |  |
| id | property | `string` | yes |  |
| roles | property | `readonly string[]` | yes |  |

## CerbosResource

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:39:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| attr | property | `Readonly<Record<string, string>>` | yes |  |
| id | property | `string` | yes |  |
| kind | property | `"trusted_external_api_operation"` | yes |  |

## CerbosVerifiedCaller

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:2:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| attributes | property | `Readonly<Record<string, unknown>> \| undefined` | no |  |
| id | property | `string` | yes |  |
| roles | property | `readonly string[] \| undefined` | no |  |

## createCerbosHttpDecisionTransport

Kind: `function`
Module: `src/features/authorization/composition/createCerbosHttpDecisionTransport.ts`
Source: `src/features/authorization/composition/createCerbosHttpDecisionTransport.ts:17:1`

Create a server-only Cerbos resource-check transport from a trusted `CERBOS_URL` output.

Invalid configuration, transport failures, unexpected HTTP responses, and malformed PDP output
return an empty decision set so the consuming authorizer denies the request. Generated clients
never receive the Cerbos URL or any PDP response.

@security The URL is accepted only at host composition; this adapter normalizes failures to deny-safe output.

### Signatures

- `(options: CreateCerbosHttpDecisionTransportOptions) => CerbosDecisionTransport`
  - options: `CreateCerbosHttpDecisionTransportOptions`
  - returns: `CerbosDecisionTransport`

## CreateCerbosHttpDecisionTransportOptions

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:72:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| cerbosUrl | property | `string` | yes |  |
| fetchAsync | property | `CerbosHttpFetch \| undefined` | no |  |

## createTrustedExternalBrokerCerbosAuthorizer

Kind: `function`
Module: `src/features/authorization/composition/createTrustedExternalBrokerCerbosAuthorizer.ts`
Source: `src/features/authorization/composition/createTrustedExternalBrokerCerbosAuthorizer.ts:27:1`

Create the server-only, fail-closed Cerbos authorization port for trusted API broker operations.

The host verifies the caller and chooses the PDP transport. Each decision maps the verified
principal to Cerbos `principal`, maps `operationId` to the resource ID, carries app, project,
environment, API, endpoint, and operation identities in resource attributes, and requests the
fixed `execute` action. Missing scope, caller, transport failure, and malformed PDP responses
always deny without exposing policy diagnostics.

@security This factory never receives client-selected targets, credentials, or PDP configuration.

### Signatures

- `(options: CreateTrustedExternalBrokerCerbosAuthorizerOptions) => TrustedExternalBrokerCerbosAuthorizer`
  - options: `CreateTrustedExternalBrokerCerbosAuthorizerOptions`
  - returns: `TrustedExternalBrokerCerbosAuthorizer`

## CreateTrustedExternalBrokerCerbosAuthorizerOptions

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:83:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| decideAsync | property | `CerbosDecisionTransport` | yes |  |
| resolveVerifiedCaller | property | `ResolveVerifiedCerbosCaller` | yes |  |

## ResolveVerifiedCerbosCaller

Kind: `unknown`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:64:1`

## TrustedExternalBrokerAuthorizationInput

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:23:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| context | property | `{ readonly caller: unknown; readonly scope: TrustedExternalBrokerScope; }` | yes |  |
| request | property | `TrustedExternalBrokerOperation` | yes |  |

## TrustedExternalBrokerCerbosAuthorizer

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:89:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| authorizeAsync | method | `(input: TrustedExternalBrokerAuthorizationInput) => Promise<boolean>` | yes |  |

## TrustedExternalBrokerOperation

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:16:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| apiId | property | `string` | yes |  |
| endpointId | property | `string` | yes |  |
| operationId | property | `string` | yes |  |

## TrustedExternalBrokerScope

Kind: `type`
Module: `src/types/cerbosAuthorization.ts`
Source: `src/types/cerbosAuthorization.ts:9:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| appId | property | `string` | yes |  |
| environment | property | `string` | yes |  |
| projectId | property | `string` | yes |  |
