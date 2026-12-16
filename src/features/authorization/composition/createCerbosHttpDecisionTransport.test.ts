import { describe, expect, it } from 'bun:test';

import { createCerbosHttpDecisionTransport } from './createCerbosHttpDecisionTransport.js';

const pdpResource = { kind: 'trusted_external_api_operation', id: 'read' };

const request = {
  principal: { id: 'user-1', roles: [], attr: {} },
  resource: { kind: 'trusted_external_api_operation', id: 'read', attr: {} },
  actions: ['execute'] as readonly [string],
};

describe('createCerbosHttpDecisionTransport', () => {
  it('posts a resource-check request and normalizes an allow decision', async () => {
    const calls: unknown[][] = [];
    const decideAsync = createCerbosHttpDecisionTransport({
      cerbosUrl: 'http://cerbos:3592',
      fetchAsync: (...args) => {
        calls.push(args);
        return Promise.resolve(
          new Response(
            JSON.stringify({
              results: [{ resource: pdpResource, actions: { execute: 'EFFECT_ALLOW' } }],
            }),
          ),
        );
      },
    });

    expect(await decideAsync(request)).toEqual({
      results: [{ action: 'execute', effect: 'allow', resource: pdpResource }],
    });
    expect(calls[0]?.[0]).toBe('http://cerbos:3592/api/check/resources');
  });

  it('fails closed for unavailable, malformed, and non-allow PDP responses', async () => {
    const unavailable = createCerbosHttpDecisionTransport({
      cerbosUrl: 'http://cerbos:3592',
      fetchAsync: async () => Promise.reject(new Error('unavailable')),
    });
    const malformed = createCerbosHttpDecisionTransport({
      cerbosUrl: 'http://cerbos:3592',
      fetchAsync: () => Promise.resolve(new Response(JSON.stringify({ results: [] }))),
    });
    const deny = createCerbosHttpDecisionTransport({
      cerbosUrl: 'http://cerbos:3592',
      fetchAsync: () =>
        Promise.resolve(
          new Response(JSON.stringify({ results: [{ actions: { execute: 'EFFECT_DENY' } }] })),
        ),
    });

    expect(await unavailable(request)).toEqual({ results: [] });
    expect(await malformed(request)).toEqual({ results: [] });
    expect(await deny(request)).toEqual({ results: [{ action: 'execute', effect: 'deny' }] });
  });
});

describe('createCerbosHttpDecisionTransport actions', () => {
  it('reads the effect of an arbitrary requested action and ignores other actions', async () => {
    const decideAsync = createCerbosHttpDecisionTransport({
      cerbosUrl: 'http://cerbos:3592',
      fetchAsync: () =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              results: [
                {
                  resource: { kind: 'any_kind', id: 'read' },
                  actions: { grant: 'EFFECT_ALLOW', execute: 'EFFECT_DENY' },
                },
              ],
            }),
          ),
        ),
    });
    const base = { ...request, resource: { ...request.resource, kind: 'any_kind' } };

    expect(await decideAsync({ ...base, actions: ['grant'] })).toEqual({
      results: [{ action: 'grant', effect: 'allow', resource: { kind: 'any_kind', id: 'read' } }],
    });
    expect(await decideAsync({ ...base, actions: ['revoke'] })).toEqual({ results: [] });
  });
});

describe('createCerbosHttpDecisionTransport resource identity', () => {
  const allowWith = (resource: unknown) =>
    createCerbosHttpDecisionTransport({
      cerbosUrl: 'http://cerbos:3592',
      fetchAsync: () =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              results: [
                {
                  ...(resource === undefined ? {} : { resource }),
                  actions: { execute: 'EFFECT_ALLOW' },
                },
              ],
            }),
          ),
        ),
    });

  it('returns no result for an allow without resource identity', async () => {
    expect(await allowWith(undefined)(request)).toEqual({ results: [] });
    expect(await allowWith({ kind: pdpResource.kind })(request)).toEqual({ results: [] });
    expect(await allowWith({ kind: 1, id: 'read' })(request)).toEqual({ results: [] });
  });

  it('returns no result for an allow with a mismatched resource kind or ID', async () => {
    expect(await allowWith({ kind: 'other_kind', id: 'read' })(request)).toEqual({ results: [] });
    expect(await allowWith({ kind: pdpResource.kind, id: 'write' })(request)).toEqual({
      results: [],
    });
  });

  it('keeps a deny effect even when the resource identity is mismatched', async () => {
    const decideAsync = createCerbosHttpDecisionTransport({
      cerbosUrl: 'http://cerbos:3592',
      fetchAsync: () =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              results: [{ resource: { kind: 'x', id: 'y' }, actions: { execute: 'EFFECT_DENY' } }],
            }),
          ),
        ),
    });
    expect(await decideAsync(request)).toEqual({
      results: [{ action: 'execute', effect: 'deny', resource: { kind: 'x', id: 'y' } }],
    });
  });
});
