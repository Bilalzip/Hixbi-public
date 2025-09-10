// src/db/sql.ts
import { neon, neonConfig } from '@neondatabase/serverless';



export function createSqlClient(databaseUrl: string) {
  return neon(databaseUrl);
}
