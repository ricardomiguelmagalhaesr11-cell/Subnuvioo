import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL?.trim();
const globalForDb = globalThis as typeof globalThis & { subnuvioPool?: Pool };

export const pool = connectionString
  ? globalForDb.subnuvioPool ?? new Pool({ connectionString, connectionTimeoutMillis: 5000 })
  : null;

if (pool && process.env.NODE_ENV !== 'production') {
  globalForDb.subnuvioPool = pool;
}

export const db = pool ? drizzle(pool) : null;
