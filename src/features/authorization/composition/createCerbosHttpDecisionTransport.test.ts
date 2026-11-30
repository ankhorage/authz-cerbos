import { describe, expect, it } from 'bun:test';

import { createCerbosHttpDecisionTransport } from './createCerbosHttpDecisionTransport.js';

const request = {
  principal: { id: 'user-1', roles: [], attr: {} },
  resource: { kind: 'trusted_external_api_operation' as const, id: 'read', attr: {} },
  actions: ['execute'] as const,
};

describe('createCerbosHttpDecisionTransport', () => {
  it('posts a resource-check request and normalizes an allow decision', async () => {
    const calls: unknown[][] = [];
    const decideAsync = createCerbosHttpDecisionTransport({
      cerbosUrl: 'http://cerbos:3592',
      fetchAsync: (...args) => {
        calls.push(args);
        return Promise.resolve(
          new Response(JSON.stringify({ results: [{ actions: { execute: 'EFFECT_ALLOW' } }] })),
        );
      },
    });

    expect(await decideAsync(request)).toEqual({
      results: [{ action: 'execute', effect: 'allow' }],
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
