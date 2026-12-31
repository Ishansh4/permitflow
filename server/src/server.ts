/**
 * Entry point: open the SQLite database, seed it on first run, and listen.
 */

import { createApp } from './app.js';
import { createDatabase } from './db/database.js';
import { PermitRepository } from './repository/permitRepository.js';
import { seed } from './db/seed.js';

const PORT = Number(process.env.PORT ?? 4000);
const DB_PATH = process.env.DB_PATH ?? 'permitflow.db';

const db = createDatabase(DB_PATH);

// Seed demo data the first time the app runs against an empty database.
const repo = new PermitRepository(db);
if (repo.count() === 0) {
  seed(db);
  console.log('Seeded demo permits.');
}

const app = createApp(db);
app.listen(PORT, () => {
  console.log(`PermitFlow API listening on http://localhost:${PORT}`);
});
