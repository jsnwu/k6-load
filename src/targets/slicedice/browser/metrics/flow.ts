import { Trend } from 'k6/metrics';

/**
 * Wall-clock duration per logical browser flow (Login, MenuPage, etc.).
 *
 * k6 `group()` does not reliably tag async browser work (see k6 docs + gh#2728); use this
 * Trend with a `flow` tag instead for aggregations in Grafana/Influx.
 */
export const browserFlowDuration = new Trend('browser_flow_duration', true);
