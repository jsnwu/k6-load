import type { Options } from 'k6/options';
import { buildTags } from '../../../lib/tags';
import { readsScenario, readsStages } from './scenarios/reads';

export { readsScenario };

export const options: Options = {
  scenarios: {
    read: {
      executor: 'ramping-vus',
      stages: readsStages,
      exec: 'readsScenario',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.1'],
    http_req_duration: ['p(95)<2000'],
  },
  tags: buildTags('slicedice'),
};
