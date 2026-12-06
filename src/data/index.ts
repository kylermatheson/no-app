import { randomUUID } from 'expo-crypto';

import { db } from '../db/client';
import { requestSync } from '../sync/runner';
import { getUserId } from '../sync/session';
import { createRepo, type Repo } from './repo';

const base = createRepo(db, { uuid: randomUUID, getUserId });

/** Wrap a write so a sync is requested after it lands locally. */
const andSync =
  <A extends unknown[], R>(fn: (...args: A) => R) =>
  (...args: A): R => {
    const result = fn(...args);
    requestSync();
    return result;
  };

/** The app-wide data layer. Screens import from here, never from db/ or lib/. */
export const repo: Repo = {
  ...base,
  logUrge: andSync(base.logUrge),
  rateUrge: andSync(base.rateUrge),
  logSlip: andSync(base.logSlip),
  markGrounded: andSync(base.markGrounded),
  saveLifeRating: andSync(base.saveLifeRating),
  remove: andSync(base.remove),
};

export type { Repo } from './repo';
