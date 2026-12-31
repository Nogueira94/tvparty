import { Bucket } from './socket/limits.js';

const lines = new Bucket(100, 60);

/** Writes an error down. Whoever sends broken messages on purpose does not get to fill the disk with them. */
export function report(what: string, error: unknown): void {
  if (lines.take()) console.error(`[error] ${what}:`, error);
}
