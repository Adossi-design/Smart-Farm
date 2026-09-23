import { SequelizeStorage, Umzug } from 'umzug';
import { sequelize } from './db.js';
import * as initial from './migrations/001-initial.js';
import * as messagingAndTimeline from './migrations/002-messaging-and-order-timeline.js';

// Add new migrations to the end of this list; never edit one that has already shipped.
const migrations = [
  { name: '001-initial', module: initial },
  { name: '002-messaging-and-order-timeline', module: messagingAndTimeline }
];

export const migrator = new Umzug({
  migrations: migrations.map(({ name, module }) => ({
    name,
    up: ({ context }) => module.up(context),
    down: ({ context }) => module.down(context)
  })),
  context: sequelize.getQueryInterface(),
  storage: new SequelizeStorage({ sequelize, tableName: 'schema_migrations' }),
  logger: undefined
});

export async function migrate() {
  const applied = await migrator.up();
  return applied.map((m) => m.name);
}
