import { describe, expect, it } from 'bun:test';

import { createTrustedExternalBrokerCerbosAuthorizer } from './createTrustedExternalBrokerCerbosAuthorizer.js';

describe('createTrustedExternalBrokerCerbosAuthorizer', () => {
  it('allows an exact verified caller and trusted operation decision', async () => {
    const { authorizer, requests } = createAllowedAuthorizer();

    expect(await authorizer.authorizeAsync(createInput())).toBe(true);
    expect(requests).toEqual([createExpectedCerbosRequest()]);
  });

  it('denies explicit, unavailable, and malformed PDP decisions', async () => {
    const deny = createAuthorizer(() => ({ results: [{ action: 'execute', effect: 'deny' }] }));
    const unavailable = createAuthorizer(() => Promise.reject(new Error('unavailable')));
    const malformed = createAuthorizer(() => ({ results: [{ action: 'read', effect: 'allow' }] }));

    expect(await deny.authorizeAsync(createInput())).toBe(false);
    expect(await unavailable.authorizeAsync(createInput())).toBe(false);
    expect(await malformed.authorizeAsync(createInput())).toBe(false);
  });

  it('denies missing verified callers and incomplete trusted scope before contacting Cerbos', async () => {
    const requests: unknown[] = [];
    const authorizer = createTrustedExternalBrokerCerbosAuthorizer({
      resolveVerifiedCaller: () => undefined,
      decideAsync: (request) => {
        requests.push(request);
        return { results: [{ action: 'execute', effect: 'allow' }] };
      },
    });

    expect(await authorizer.authorizeAsync(createInput())).toBe(false);
    expect(
      await createAuthorizer(() => ({
        results: [{ action: 'execute', effect: 'allow' }],
      })).authorizeAsync(
        createInput({
          context: {
            caller: { subject: 'user-1' },
            scope: { appId: 'app-1', projectId: '', environment: 'production' },
          },
        }),
      ),
    ).toBe(false);
    expect(requests).toEqual([]);
  });
});

it('denies a throwing host caller resolver before contacting Cerbos', async () => {
  const requests: unknown[] = [];
  const authorizer = createTrustedExternalBrokerCerbosAuthorizer({
    resolveVerifiedCaller: () => {
      throw new Error('identity unavailable');
    },
    decideAsync: (request) => {
      requests.push(request);
      return { results: [{ action: 'execute', effect: 'allow' }] };
    },
  });

  expect(await authorizer.authorizeAsync(createInput())).toBe(false);
  expect(requests).toEqual([]);
});

function createAllowedAuthorizer() {
  const requests: unknown[] = [];
  return {
    authorizer: createTrustedExternalBrokerCerbosAuthorizer({
      resolveVerifiedCaller: () => ({
        id: 'user-1',
        roles: ['member'],
        attributes: { tenant: 'acme' },
      }),
      decideAsync: (request) => {
        requests.push(request);
        return { results: [{ action: 'execute', effect: 'allow' }] };
      },
    }),
    requests,
  };
}

function createExpectedCerbosRequest() {
  return {
    principal: { id: 'user-1', roles: ['member'], attr: { tenant: 'acme' } },
    resource: {
      kind: 'trusted_external_api_operation',
      id: 'fetch-customer',
      attr: {
        appId: 'app-1',
        projectId: 'project-1',
        environment: 'production',
        apiId: 'crm',
        endpointId: 'customers',
        operationId: 'fetch-customer',
      },
    },
    actions: ['execute'],
  };
}

function createAuthorizer(
  decideAsync: Parameters<typeof createTrustedExternalBrokerCerbosAuthorizer>[0]['decideAsync'],
) {
  return createTrustedExternalBrokerCerbosAuthorizer({
    resolveVerifiedCaller: () => ({ id: 'user-1' }),
    decideAsync,
  });
}

function createInput(
  overrides: Partial<Parameters<ReturnType<typeof createAuthorizer>['authorizeAsync']>[0]> = {},
) {
  return {
    context: {
      caller: { subject: 'user-1' },
      scope: { appId: 'app-1', projectId: 'project-1', environment: 'production' },
    },
    request: { apiId: 'crm', endpointId: 'customers', operationId: 'fetch-customer' },
    ...overrides,
  };
}
