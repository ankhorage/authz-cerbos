import type { AuthorizationDecisionRequest } from '@ankhorage/contracts/authorization';
import { describe, expect, it } from 'bun:test';

import type {
  CerbosAuthorizationDecisionRequest,
  CerbosDecisionResponse,
} from '../../../types/cerbosAuthorization.js';
import { createCerbosAuthorizationDecider } from './createCerbosAuthorizationDecider.js';

const request: AuthorizationDecisionRequest = {
  action: 'grant',
  principal: { id: 'user-1', roles: ['owner'], attributes: { tenant: 'acme' } },
  resource: { kind: 'document', id: 'doc-1', attributes: { visibility: 'private' } },
};

function createDecider(respond: (request: CerbosAuthorizationDecisionRequest) => unknown) {
  const requests: CerbosAuthorizationDecisionRequest[] = [];
  const decider = createCerbosAuthorizationDecider({
    decideAsync: (cerbosRequest) => {
      requests.push(cerbosRequest);
      return Promise.resolve(respond(cerbosRequest) as CerbosDecisionResponse);
    },
  });
  return { decider, requests };
}

const allow = (action: string, resource = { kind: 'document', id: 'doc-1' }) => ({
  results: [{ action, effect: 'allow', resource }],
});

describe('createCerbosAuthorizationDecider request mapping', () => {
  it('maps principal, roles, resource, attributes, and arbitrary action to Cerbos', async () => {
    const { decider, requests } = createDecider(() => allow('grant'));

    expect(await decider.decideAsync(request)).toEqual({ effect: 'allow' });
    expect(requests).toEqual([
      {
        principal: { id: 'user-1', roles: ['owner'], attr: { tenant: 'acme' } },
        resource: { kind: 'document', id: 'doc-1', attr: { visibility: 'private' } },
        actions: ['grant'],
      },
    ]);
  });

  it('defaults absent roles and attributes to empty values', async () => {
    const { decider, requests } = createDecider(() => allow('revoke'));

    await decider.decideAsync({
      action: 'revoke',
      principal: { id: 'user-1' },
      resource: { kind: 'x', id: 'y' },
    });

    expect(requests[0]).toEqual({
      principal: { id: 'user-1', roles: [], attr: {} },
      resource: { kind: 'x', id: 'y', attr: {} },
      actions: ['revoke'],
    });
  });

  it('exposes context as a resource attribute instead of discarding it', async () => {
    const { decider, requests } = createDecider(() => allow('grant'));

    await decider.decideAsync({ ...request, context: { ip: '10.0.0.1', mfa: true } });

    expect(requests[0]?.resource.attr).toEqual({
      visibility: 'private',
      context: { ip: '10.0.0.1', mfa: true },
    });
  });
});

describe('createCerbosAuthorizationDecider request validation', () => {
  it('denies ambiguous or non-serializable context and attributes without contacting Cerbos', async () => {
    const { decider, requests } = createDecider(() => allow('grant'));
    const invalid: unknown[] = [
      {
        ...request,
        context: { a: 1 },
        resource: { ...request.resource, attributes: { context: 'x' } },
      },
      { ...request, context: { fn: () => true } },
      { ...request, context: ['not', 'a', 'record'] },
      { ...request, context: null },
      { ...request, principal: { id: 'user-1', attributes: { when: () => true } } },
    ];

    for (const item of invalid) {
      expect(await decider.decideAsync(item as AuthorizationDecisionRequest)).toEqual({
        effect: 'deny',
      });
    }
    expect(requests).toEqual([]);
  });

  it('denies invalid requests without contacting Cerbos', async () => {
    const { decider, requests } = createDecider(() => allow('grant'));
    const invalid: unknown[] = [
      undefined,
      null,
      'grant',
      { ...request, action: '' },
      { ...request, action: ' ' },
      { ...request, principal: { id: '' } },
      { ...request, principal: undefined },
      { ...request, principal: { id: 'u', roles: 'admin' } },
      { ...request, principal: { id: 'u', roles: [''] } },
      { ...request, resource: { kind: '', id: 'doc-1' } },
      { ...request, resource: { kind: 'document', id: ' ' } },
      { ...request, resource: undefined },
    ];

    for (const item of invalid) {
      expect(await decider.decideAsync(item as AuthorizationDecisionRequest)).toEqual({
        effect: 'deny',
      });
    }
    expect(requests).toEqual([]);
  });
});

describe('createCerbosAuthorizationDecider decision validation', () => {
  it('denies explicit deny, missing, mismatched, ambiguous, and malformed decisions', async () => {
    const responses: unknown[] = [
      { results: [{ action: 'grant', effect: 'deny' }] },
      { results: [] },
      { results: [{ action: 'revoke', effect: 'allow' }] },
      { results: [{ action: 'grant', effect: 'maybe' }] },
      { results: [allow('grant').results[0], allow('grant').results[0]] },
      { results: [{ action: 'grant', effect: 'allow' }] },
      { results: 'allow' },
      { results: [null] },
      {},
      null,
      undefined,
      'allow',
    ];

    for (const response of responses) {
      const { decider } = createDecider(() => response);
      expect(await decider.decideAsync(request)).toEqual({ effect: 'deny' });
    }
  });

  it('denies when the provider fails synchronously or asynchronously', async () => {
    const rejecting = createCerbosAuthorizationDecider({
      decideAsync: () => Promise.reject(new Error('unavailable')),
    });
    const throwing = createCerbosAuthorizationDecider({
      decideAsync: () => {
        throw new Error('unavailable');
      },
    });

    expect(await rejecting.decideAsync(request)).toEqual({ effect: 'deny' });
    expect(await throwing.decideAsync(request)).toEqual({ effect: 'deny' });
  });
});

describe('createCerbosAuthorizationDecider resource identity validation', () => {
  it('denies an allow whose resource identity is missing, malformed, or mismatched', async () => {
    const responses: unknown[] = [
      { results: [{ action: 'grant', effect: 'allow' }] },
      { results: [{ action: 'grant', effect: 'allow', resource: null }] },
      { results: [{ action: 'grant', effect: 'allow', resource: { kind: 'document' } }] },
      { results: [{ action: 'grant', effect: 'allow', resource: { id: 'doc-1' } }] },
      allow('grant', { kind: 'document', id: 'doc-2' }),
      allow('grant', { kind: 'folder', id: 'doc-1' }),
      allow('grant', { kind: 'Document', id: 'doc-1' }),
    ];

    for (const response of responses) {
      const { decider } = createDecider(() => response);
      expect(await decider.decideAsync(request)).toEqual({ effect: 'deny' });
    }
  });

  it('allows only when the returned resource kind and ID equal the requested resource', async () => {
    const { decider } = createDecider(() => allow('grant'));

    expect(await decider.decideAsync(request)).toEqual({ effect: 'allow' });
  });
});
