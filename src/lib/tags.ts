import { loadTestType, testRunId } from './env';

/** Global metric tags: target, optional test_type / test_run from env */
export function buildTags(target: string): Record<string, string> {
  const tags: Record<string, string> = { target };
  const tt = loadTestType();
  if (tt) {
    tags.test_type = tt;
  }
  const tr = testRunId();
  if (tr) {
    tags.test_run = tr;
  }
  return tags;
}
