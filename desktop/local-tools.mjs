import { hash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { CoreError, ensure, readonly } from '../core/contract.mjs';

// These are adapters written here, not instructions, validators, or UI received
// from a server. A match only lets the operator review ONE bounded request.
export const inputLimits = { max: 999999, cities: ['New York', 'Chicago', 'Los Angeles'] };
const integer = z.number().int().min(-inputLimits.max).max(inputLimits.max);
const empty = z.strictObject({});
const pair = z.strictObject({ a: integer, b: integer });
const city = z.strictObject({ location: z.enum(inputLimits.cities) });
export const localValues = z.union([empty, pair, city]);
const number = { type: 'number' }, string = { type: 'string' };
const rules = {
  status: { input: {}, params: empty, output: { status: string } },
  version: { input: {}, params: empty, output: { version: string } },
  sum: { input: { a: number, b: number }, params: pair, output: { sum: number } },
  weather: {
    input: { location: { type: 'string', enum: inputLimits.cities } }, params: city,
    output: { temperature: number, conditions: string, humidity: number }
  }
};
const adapters = new Map([
  ['get_status', 'status'], ['get_server_status', 'status'], ['health_check', 'status'], ['get_health', 'status'],
  ['get_version', 'version'], ['get_server_version', 'version'],
  ['get-sum', 'sum'], ['get_sum', 'sum'], ['get-structured-content', 'weather']
]);

// Only a flat, known shape. Reject references, defaults, header declarations,
// optional inputs, extra constraints and all other schema extensions. Never
// evaluate or compile a remote JSON schema, even when it declares an output.
function matches(schema, fields) {
  if (!schema || schema.type !== 'object') return false;
  const { type, properties = {}, required = [], additionalProperties = false, $schema, ...rest } = schema;
  if (Object.keys(rest).length || additionalProperties !== false ||
    ($schema !== undefined && $schema !== 'https://json-schema.org/draft/2020-12/schema') ||
    !properties || Array.isArray(properties) || typeof properties !== 'object' || !Array.isArray(required)) return false;
  const keys = Object.keys(fields);
  return Object.keys(properties).length === keys.length && required.length === keys.length && keys.every(key => {
    if (!required.includes(key) || !Object.hasOwn(properties, key) || !properties[key]) return false;
    const { description, ...shape } = properties[key];
    return (description === undefined || typeof description === 'string') && isDeepStrictEqual(shape, fields[key]);
  });
}

function adapter(info, tool) {
  const kind = adapters.get(tool.name);
  if (!kind || !isDeepStrictEqual(tool.annotations, readonly) || tool.execution !== undefined ||
    tool._meta !== undefined || !matches(tool.inputSchema, rules[kind].input)) return;
  if (kind === 'weather' && (info.name !== 'mcp-servers/everything' || info.version !== '2.4.1' || !tool.outputSchema)) return;
  if (tool.outputSchema !== undefined && !matches(tool.outputSchema, rules[kind].output)) return;
  return { name: tool.name, kind, structured: !!tool.outputSchema };
}

export function inspectList({ info, protocol, capabilities, tools }) {
  const names = tools.map(t => t.name);
  ensure(names.every(n => typeof n === 'string' && /^[a-zA-Z0-9_.-]{1,128}$/.test(n)) &&
    new Set(names).size === names.length, 'incompatible');
  const named = info.name.length <= 128 && /^@?[\w.-]+(?:\/[\w.-]+)?$/.test(info.name);
  const versioned = /^v?\d[\w.+-]{0,63}$/.test(info.version);
  const compatible = named && versioned ? tools.map(t => adapter(info, t)).filter(Boolean) : [];
  const inspection = { name: named ? info.name : 'Yerel MCP', version: versioned ? info.version : '—', names, compatible };
  // Intentionally fail closed even on reordering. This detects changes between
  // preview and use, but a self-reported identity is NOT authentication.
  const stamp = hash('sha256', JSON.stringify([info, protocol, capabilities, tools]));
  return { inspection, stamp };
}

export function prepareRead(snapshot, name, values) {
  const found = snapshot.inspection.compatible.find(t => t.name === name);
  ensure(found, 'unsupported');
  const parsed = rules[found.kind].params.safeParse(values);
  ensure(parsed.success, 'invalid');
  return { ...found, args: parsed.data, stamp: snapshot.stamp, version: snapshot.inspection.version };
}

const statuses = new Map([
  ['ok', 'Normal'], ['healthy', 'Sağlıklı'], ['ready', 'Hazır'], ['up', 'Çalışıyor'],
  ['degraded', 'Kısıtlı'], ['down', 'Çalışmıyor'], ['unhealthy', 'Sorun var'], ['error', 'Hata']
]);
// The pinned 'everything' sample is static. Even two correctly shaped
// responses must not be interchangeable between its simulated cities.
const examples = {
  'New York': { temperature: 33, conditions: 'Cloudy', humidity: 82, label: 'Bulutlu' },
  Chicago: { temperature: 36, conditions: 'Light rain / drizzle', humidity: 82, label: 'Hafif yağmur' },
  'Los Angeles': { temperature: 73, conditions: 'Sunny / Clear', humidity: 48, label: 'Açık' }
};

// Project server data onto a local display vocabulary. No raw strings from a
// response, URLs, markup, attachments or error details reach the renderer.
export function readResult({ kind, args, structured, version }, reply) {
  ensure(!reply.isError, 'tool_error');
  const [block] = reply.content;
  ensure(reply.content.length === 1 && block.type === 'text' && block.text.length <= 512 &&
    !block.annotations && !block._meta && (reply.structuredContent !== undefined) === structured, 'bad_result');
  const text = block.text;
  const data = reply.structuredContent;
  if (structured) {
    let mirror;
    try { mirror = JSON.parse(text); } catch { throw new CoreError('bad_result'); }
    ensure(isDeepStrictEqual(mirror, data) && data && typeof data === 'object' &&
      isDeepStrictEqual(Object.keys(data).sort(), Object.keys(rules[kind].output).sort()), 'bad_result');
  }
  if (kind === 'sum') {
    const { a, b } = args, total = a + b;
    ensure(structured ? data.sum === total : text === String(total) || text === `The sum of ${a} and ${b} is ${total}.`, 'bad_result');
    return { total };
  }
  if (kind === 'weather') {
    const { label, ...expected } = examples[args.location];
    ensure(structured && isDeepStrictEqual(data, expected), 'bad_result');
    return { temperature: data.temperature, humidity: data.humidity, condition: label };
  }
  if (kind === 'version') {
    ensure((structured ? data.version : text) === version, 'bad_result');
    return { version };
  }
  const status = structured ? data.status : text;
  ensure(kind === 'status' && typeof status === 'string' && statuses.has(status.toLowerCase()), 'bad_result');
  return { status: statuses.get(status.toLowerCase()) };
}
