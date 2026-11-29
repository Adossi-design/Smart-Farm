import fs from 'node:fs';
import path from 'node:path';
import { Op, Sequelize } from 'sequelize';
import { config } from './config.js';

const createSequelize = () => {
  if (config.databaseUrl) {
    return new Sequelize(config.databaseUrl, {
      dialect: 'postgres',
      logging: false,
      dialectOptions: config.databaseSsl ? { ssl: { require: true, rejectUnauthorized: false } } : {}
    });
  }

  if (config.sqlitePath !== ':memory:') {
    fs.mkdirSync(path.dirname(config.sqlitePath), { recursive: true });
  }
  return new Sequelize({ dialect: 'sqlite', storage: config.sqlitePath, logging: false });
};

export const sequelize = createSequelize();

export const isPostgres = sequelize.getDialect() === 'postgres';

// Case-insensitive "contains" match that works on both SQLite and Postgres.
// Wildcard characters are stripped because SQLite LIKE has no default escape character.
export const containsInsensitive = (value) => {
  const cleaned = value.replace(/[\\%_]/g, ' ');
  return { [isPostgres ? Op.iLike : Op.like]: `%${cleaned}%` };
};
