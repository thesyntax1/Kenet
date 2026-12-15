import { dirname, join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { DEFAULT_INHERITED_ENV_VARS } from '@modelcontextprotocol/client/stdio';
import { z } from 'zod';
import { ensure, nonce } from '../../core/contract.mjs';
import { attempt, cities, fields, identity, input, output, reading, tool } from './contract.mjs';

const here = import.meta.dirname;
const modules = resolve(here, '../../node_modules');
const blank = Object.fromEntries(DEFAULT_INHERITED_ENV_VARS.map(key => [key, '']));

// Only a reviewed profile gets an executable route. The caller cannot supply
// the server path, the method or a replacement time zone when calling it.
export function clockProfile({ id, title, zone }) {
  const args = input.parse({ zone });
  return {
    id, title, subtitle: cities[zone], icon: 'clock', identity,
    scope: `${cities[zone]} (${zone}) için bu bilgisayarın saatini kullanır. Konum, hesap veya ağ erişimi gerektirmez.`,
    prepare() {
      ensure(!here.includes('*'), 'runtime');
      return {
        challenge: nonce(),
        profile: {
          command: process.execPath, cwd: here, stderr: 'ignore', maxBufferSize: 128 * 1024,
          env: { ...blank, PATH: dirname(process.execPath) },
          args: ['--permission', `--allow-fs-read=${here}`, `--allow-fs-read=${modules}`, join(here, 'server.mjs')]
        }
      };
    },
    tools: [{
      id: 'clock', name: tool, title: `Dünya saati · ${cities[zone]}`,
      description: `${cities[zone]} için güncel tarih, saat ve UTC farkı.`,
      inputSchema: z.toJSONSchema(input), outputSchema: z.toJSONSchema(output), values: fields,
      fields: { city: 'Şehir / bölge', day: 'Tarih', hour: 'Yerel saat', offset: 'Saat farkı' },
      params: id => ({ arguments: args, _meta: { [attempt]: id } }),
      verify(reply, id) {
        const data = output.parse(reply.structuredContent);
        ensure(reply._meta?.[attempt] === id && data.zone === zone && Math.abs(Date.now() - data.at) <= 8000 &&
          reply.content?.length === 1 && reply.content[0].type === 'text' &&
          isDeepStrictEqual(JSON.parse(reply.content[0].text), data) &&
          isDeepStrictEqual(reading(zone, data.at), data.values), 'unverified');
        return { review: false, values: data.values };
      }
    }]
  };
}
