import http from 'k6/http';
import type { Options } from 'k6/options';
import { envPrefixed } from '../../lib/env';
import { buildTags } from '../../lib/tags';

const defaultBase = 'https://swapi.dev/api';

export const options: Options = {
  stages: [
    { duration: '20s', target: 3 },
    { duration: '1m', target: 8 },
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.1'],
    http_req_duration: ['p(95)<3000'],
  },
  tags: buildTags('starwars'),
};

export default function (): void {
  const base = (envPrefixed('STARWARS', 'BASE_URL') ?? defaultBase).replace(/\/$/, '');

  http.get(`${base}/people/1/`, { tags: { name: 'starwars_people' } });
  http.get(`${base}/films/1/`, { tags: { name: 'starwars_films' } });
}
