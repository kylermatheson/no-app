import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from './schema';

/** The phone's database. `enableChangeListener` powers live queries on screens. */
const sqlite = openDatabaseSync('app.db', { enableChangeListener: true });

export const db = drizzle(sqlite, { schema });
