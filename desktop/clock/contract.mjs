import { z } from 'zod';

export const cities = {
  'Europe/Istanbul': 'İstanbul', 'Europe/London': 'Londra', 'Europe/Berlin': 'Berlin',
  'Europe/Paris': 'Paris', 'Europe/Rome': 'Roma', 'Europe/Madrid': 'Madrid',
  'Europe/Amsterdam': 'Amsterdam', 'Europe/Athens': 'Atina', 'Europe/Moscow': 'Moskova',
  'Asia/Baku': 'Bakü', 'Asia/Dubai': 'Dubai', 'Asia/Riyadh': 'Riyad', 'Asia/Kolkata': 'Yeni Delhi',
  'Asia/Shanghai': 'Şanghay', 'Asia/Tokyo': 'Tokyo', 'Asia/Seoul': 'Seul', 'Asia/Singapore': 'Singapur',
  'Africa/Cairo': 'Kahire', 'Africa/Johannesburg': 'Johannesburg', 'Africa/Casablanca': 'Kazablanka',
  'America/New_York': 'New York', 'America/Los_Angeles': 'Los Angeles', 'America/Chicago': 'Chicago',
  'America/Toronto': 'Toronto', 'America/Sao_Paulo': 'São Paulo', 'America/Mexico_City': 'Meksiko',
  'Australia/Sydney': 'Sidney', 'Pacific/Auckland': 'Auckland', UTC: 'UTC'
};
export const zone = z.enum(Object.keys(cities));
export const identity = { name: 'kenet-clock', version: '1.0.0' };
export const tool = 'kenet_saat';
export const attempt = 'kenet.local/attempt';
export const input = z.strictObject({ zone });
export const fields = z.strictObject({ city: z.string(), day: z.string(), hour: z.string(), offset: z.string() });
export const output = z.strictObject({ at: z.number().int().positive(), zone, values: fields });

export function reading(timeZone, at) {
  const parts = new Intl.DateTimeFormat('tr-TR', {
    timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'longOffset'
  }).formatToParts(at);
  const part = type => parts.find(p => p.type === type).value;
  return {
    city: cities[timeZone], day: new Intl.DateTimeFormat('tr-TR', { timeZone, dateStyle: 'full' }).format(at),
    hour: `${part('hour')}:${part('minute')}:${part('second')}`, offset: part('timeZoneName').replace('GMT', 'UTC')
  };
}
