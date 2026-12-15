import { randomBytes } from 'node:crypto';
import { z } from 'zod';

export const identity = { name: 'kenet-core', version: '0.1.0-alpha.1' };
export const revisionKey = 'kenet.local/revision';
export const operationKey = 'kenet.local/operation';
export const readonly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
export const empty = z.strictObject({});
export const nonce = () => randomBytes(16).toString('hex');
export const validId = id => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);
export const validOwner = id => typeof id === 'string' && /^[0-9a-f]{48}$/.test(id);

// Only these local error codes cross a trust boundary, never an exception
// message, SDK diagnostic or upstream text.
export class CoreError extends Error {}
export function ensure(condition, code) {
  if (!condition) throw new CoreError(code);
}
export const codeOf = error => error instanceof CoreError ? error.message : 'unverified';

export function catalog(sources) {
  const index = new Map();
  const ids = new Set();
  for (const source of sources) {
    ensure(typeof source.id === 'string' && /^[a-z][a-z0-9-]{0,23}$/.test(source.id) && !ids.has(source.id), 'bad_profile');
    ids.add(source.id);
    for (const tool of source.tools) {
      const route = `${source.id}__${tool.name}`;
      ensure(typeof tool.name === 'string' && /^[a-zA-Z0-9_.-]{1,96}$/.test(tool.name) && !index.has(route), 'bad_profile');
      const output = z.strictObject({
        route: z.literal(route), at: z.number().int().positive(), ms: z.number().int().nonnegative(),
        review: z.boolean(), values: tool.values
      });
      index.set(route, { route, source, tool, output });
    }
  }
  return index;
}

// Never guess a connection from the current set of grants. Even when only one
// project is enabled, the unqualified name of a shared tool stays ambiguous.
export function resolve(index, route) {
  if (index.has(route)) return index.get(route);
  const matches = [...index.values()].filter(entry => entry.tool.name === route);
  throw new CoreError(matches.length > 1 ? 'ambiguous' : matches.length ? 'qualified_required' : 'unknown');
}
